import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import type { Exercise } from "../../../../contract";
import { bodyweightOn, type WorkoutDetail } from "../../../../log";
import { bestEstimate, isRecord, isWorkSet, tonnage } from "../../../../strength";
import { formatChange, formatDay, formatKg } from "../../../utils/format";
import { useWorkoutActions } from "../api/workouts";
import { useIntents } from "../hooks/useIntents";
import { useSettledTaps } from "../hooks/useSettledTaps";
import { type EntryPlan, entryPlans, outcomeOf } from "../utils/ledger";
import {
  type Intent,
  NO_INTENT,
  plannedFrom,
  type Row,
  type SetValues,
  valuesOf,
  withChange,
  withoutRow,
  withRow,
  withSet,
} from "../utils/plan";
import { nextPlanned, nextUp, setNumbers } from "../utils/session";
import { ExerciseDetail } from "./ExerciseDetail";
import { ExerciseSheet } from "./ExerciseSheet";
import { SessionDetails } from "./SessionDetails";
import { SessionHead, type Undoable } from "./SessionHead";
import { type RowActions, SetRow } from "./SetRow";
import { Sparkline } from "./Sparkline";

type Props = {
  readonly workout: WorkoutDetail;
  readonly workouts: readonly WorkoutDetail[];
  readonly exercises: readonly Exercise[];
};

/** How long a deletion is offered back. */
const UNDO_MS = 8000;

/** How many sessions a sparkline spans. */
const SPARK_SESSIONS = 8;

/** Where an exercise stood coming in: its trend, else last session's best. */
const Standing = ({ plan }: { readonly plan: EntryPlan }) => {
  const { fit, points } = plan.trend;
  return (
    <>
      <Sparkline points={points.slice(-SPARK_SESSIONS)} />
      <span className="standing numeric">
        {fit !== null
          ? `${formatKg(fit.at(0))} ${formatChange(fit.slope)}/wk`
          : plan.lastBestKg !== null
            ? `last ${formatKg(plan.lastBestKg)}`
            : plan.past.length === 0 && "new"}
      </span>
    </>
  );
};

/**
 * One workout as a ledger, open to change whether it is under way or long finished: every exercise and every set on one
 * page that never moves by itself, each set typed into, ticked off and deleted where it stands. An exercise's name
 * opens it in full. Finished, it shows what was done; an exercise added, or given another set, is laid out to log.
 */
export const WorkoutEditor = ({ workout, workouts, exercises }: Props) => {
  const actions = useWorkoutActions();
  const [path, navigate] = useLocation();
  const opened = new URLSearchParams(useSearch()).get("exercise");
  const underWay = workout.finishedAt === null;
  const [intents, setIntents] = useIntents(workout.id, underWay);
  const [chosen, setChosen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [undoable, setUndoable] = useState<Undoable | null>(null);
  useSettledTaps();

  useEffect(() => {
    if (undoable === null) {
      return;
    }
    const timer = setTimeout(() => setUndoable(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undoable]);

  const plans = entryPlans(workout, workouts, intents);
  const rows = plans.flatMap((plan) => plan.rows);
  const sets = workout.entries.flatMap((entry) => entry.sets);
  const loggedTimes = sets.map((set) => set.loggedAt).sort();
  const up = nextUp(plans, chosen);
  const nextIn = (plan: EntryPlan) => (plan === up ? (nextPlanned(plan.rows)?.index ?? null) : null);
  const detail = plans.find((plan) => plan.id === opened);

  const setIntent = (plan: EntryPlan, intent: Intent) => setIntents((before) => new Map(before).set(plan.id, intent));
  const change = (plan: EntryPlan, row: Row, patch: Partial<SetValues>) => {
    if (row.kind === "logged") {
      actions.updateSet(row.set, patch);
    } else {
      setIntent(plan, withChange(plan.rows, plan.intent, row.index, patch));
    }
  };
  const toggle = (plan: EntryPlan, row: Row) => {
    setChosen(plan.id);
    if (row.kind === "logged") {
      actions.removeSet(row.set);
      setIntent(plan, withRow(plan.intent, row.index, row.set));
    } else {
      actions.addSet(plan.entry, row.values, row.index);
    }
  };
  const logAll = (plan: EntryPlan) => {
    const first = nextPlanned(plan.rows);
    if (first !== null) {
      actions.addSets(plan.entry, plannedFrom(plan.rows, plan.intent, first.index, first.values));
    }
  };
  const addSet = (plan: EntryPlan) => {
    setChosen(plan.id);
    setUndoable(null);
    setIntent(plan, withSet(plan.rows, plan.intent, plan.lastTime));
  };
  const deleteRow = (plan: EntryPlan, row: Row, number: string) => {
    // Without an intent of its own a finished exercise shows just what is logged, so there is nothing to note.
    const noted = underWay || intents.has(plan.id);
    if (noted) {
      setIntent(plan, withoutRow(plan.intent, row.index));
    }
    if (row.kind === "logged") {
      actions.removeSet(row.set);
    }
    setUndoable({
      label: `${plan.exercise.name} ${number}`,
      undo: () => {
        if (row.kind === "logged") {
          actions.restoreSet(row.set);
        }
        if (noted) {
          setIntents((before) =>
            new Map(before).set(plan.id, withRow(before.get(plan.id) ?? plan.intent, row.index, valuesOf(row))),
          );
        }
        setUndoable(null);
      },
    });
  };
  const deleteEntry = (plan: EntryPlan) => {
    const intent = intents.get(plan.id);
    actions.removeEntry(plan.entry);
    setUndoable({
      label: plan.exercise.name,
      undo: () => {
        const id = actions.restoreEntry(plan.entry);
        if (intent !== undefined) {
          setIntents((before) => new Map(before).set(id, intent));
        }
        setUndoable(null);
      },
    });
  };
  const actionsFor =
    (plan: EntryPlan, numbers: readonly string[]) =>
    (index: number): RowActions => {
      const at = plan.rows.findIndex((row) => row.index === index);
      const row = plan.rows[at];
      return {
        onFigures: (figures) => row && change(plan, row, figures),
        onKind: () => row && change(plan, row, { kind: valuesOf(row).kind === "warmup" ? "work" : "warmup" }),
        onLog: () => row && toggle(plan, row),
        onDelete: () => row && deleteRow(plan, row, numbers[at] ?? ""),
      };
    };

  const openDetail = (plan: EntryPlan) => navigate(`${path}?exercise=${plan.id}`, { state: { overLedger: true } });
  const closeDetail = () => {
    // Back to the entry it was opened from, or, opened by its address, to the ledger in its place.
    if (window.history.state?.overLedger === true) {
      window.history.back();
    } else {
      navigate(path, { replace: true });
    }
  };

  const records = plans.flatMap(({ entry, exercise, past }) => {
    const best = bestEstimate(entry.sets);
    const before = past.flatMap((session) => session.sets);
    return best !== null && isRecord(best.set, before)
      ? [{ id: entry.id, name: exercise.name, maxKg: best.maxKg }]
      : [];
  });
  const rpes = sets.filter(isWorkSet).flatMap(({ rpe }) => (rpe === null ? [] : [rpe]));
  const figures = [
    { label: "Sets", value: rows.length === sets.length ? String(sets.length) : `${sets.length}/${rows.length}` },
    { label: "Tonnes", value: (tonnage(sets) / 1000).toFixed(2) },
    ...(underWay
      ? []
      : [
          {
            label: "Mean RPE",
            value: rpes.length === 0 ? "–" : formatKg(rpes.reduce((sum, rpe) => sum + rpe, 0) / rpes.length),
          },
        ]),
  ];

  return (
    <div className={underWay ? "session under-way" : "session"}>
      <div className="session-top">
        <SessionHead
          loggedTimes={underWay ? loggedTimes : null}
          figures={figures}
          undoable={detail === undefined ? undoable : null}
        >
          <button
            type="button"
            className="text-button"
            onClick={() => {
              if (underWay) {
                actions.finish(workout);
              } else {
                actions.update(workout, { finishedAt: null });
              }
              navigate(underWay ? `/workouts/${workout.id}` : "/");
            }}
          >
            {underWay ? "Finish" : "Reopen"}
          </button>
        </SessionHead>
        <div className="set-row caption" aria-hidden="true">
          <span />
          <span>#</span>
          <span>Last</span>
          <span>kg</span>
          <span>reps</span>
          <span>RPE</span>
          <span>e1RM</span>
          <span>Δ</span>
          <span />
        </div>
      </div>

      {!underWay && (
        <h1 className="session-title">
          {workout.name ?? "Workout"} <span>{formatDay(workout.date)}</span>
        </h1>
      )}
      {!underWay && records.length > 0 && (
        <ul className="records-made">
          {records.map((record) => (
            <li key={record.id}>
              <span className="pr">PR</span>
              <span>{record.name}</span>
              <span className="numeric">{formatKg(record.maxKg)} e1RM</span>
            </li>
          ))}
        </ul>
      )}

      {plans.map((plan) => {
        const numbers = setNumbers(plan.rows);
        const rowActions = actionsFor(plan, numbers);
        const next = nextIn(plan);
        return (
          <section key={plan.id} aria-label={plan.exercise.name} onFocus={() => setChosen(plan.id)}>
            <header className="exercise-row">
              <h2>
                <button type="button" className="exercise-name" onClick={() => openDetail(plan)}>
                  {plan.exercise.name}
                </button>
              </h2>
              <Standing plan={plan} />
              {plan.rows.length === 0 && (
                <button type="button" className="text-button danger" onClick={() => deleteEntry(plan)}>
                  Delete
                </button>
              )}
              <button type="button" className="text-button" onClick={() => addSet(plan)}>
                + set
              </button>
            </header>
            {plan.entry.notes.trim() !== "" && <p className="entry-note">{plan.entry.notes}</p>}
            <ol className="set-rows">
              {plan.rows.map((row, at) => (
                <SetRow
                  key={row.index}
                  row={row}
                  number={numbers[at] ?? ""}
                  exercise={plan.exercise}
                  past={[row.previous]}
                  next={row.index === next}
                  outcome={outcomeOf(row, plan)}
                  {...rowActions(row.index)}
                />
              ))}
            </ol>
          </section>
        );
      })}
      <button type="button" className="text-button add-exercise" onClick={() => setPicking(true)}>
        + exercise
      </button>

      <SessionDetails
        workout={workout}
        actions={actions}
        onRemove={() => {
          actions.remove(workout);
          navigate(underWay ? "/" : "/history");
        }}
      />

      {picking && (
        <ExerciseSheet
          exercises={exercises}
          workouts={workouts}
          onClose={() => setPicking(false)}
          onPick={(exerciseId) => {
            const id = actions.addEntry(workout, exerciseId);
            // Laid out from last session even in a workout that is over, to be caught up on.
            setIntents((before) => new Map(before).set(id, NO_INTENT));
            setChosen(id);
            setPicking(false);
          }}
        />
      )}
      {detail !== undefined && (
        <ExerciseDetail
          key={detail.id}
          plan={detail}
          bodyweightKg={bodyweightOn(workouts, workout.date)}
          head={
            <SessionHead loggedTimes={underWay ? loggedTimes : null} figures={figures} undoable={undoable}>
              <button type="button" className="text-button" onClick={closeDetail}>
                Close
              </button>
            </SessionHead>
          }
          next={nextIn(detail)}
          actionsFor={actionsFor(detail, setNumbers(detail.rows))}
          onAddSet={() => addSet(detail)}
          onLogAll={() => logAll(detail)}
          onPick={(weightKg, reps) => {
            const next = nextPlanned(detail.rows);
            if (next !== null) {
              change(detail, next, { weightKg, reps });
            }
          }}
          onNotes={(notes) => actions.updateEntry(detail.entry, notes)}
          onRemove={() => {
            deleteEntry(detail);
            closeDetail();
          }}
          onClose={closeDetail}
        />
      )}
    </div>
  );
};
