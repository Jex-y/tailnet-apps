import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { bestEstimate, tonnage } from "../../../../strength";
import { DEFAULT_WINDOW } from "../../../../trend";
import { formatChange, formatKg, formatShortDay } from "../../../utils/format";
import { TrendChart } from "../../exercises/components/TrendChart";
import type { EntryPlan } from "../utils/ledger";
import { nextPlanned, setNumbers } from "../utils/session";
import { LoadTable } from "./LoadTable";
import { type RowActions, SetRow } from "./SetRow";

/** How many past sessions fit beside today's figures on a phone. */
const SESSIONS = 3;

type Props = {
  readonly plan: EntryPlan;
  readonly bodyweightKg: number | null;
  /** The bar the ledger has at its top, with its clocks. */
  readonly head: ReactNode;
  /** The place of the set to do next, if it is in this exercise. */
  readonly next: number | null;
  readonly actionsFor: (index: number) => RowActions;
  readonly onAddSet: () => void;
  /** Logs every set still to do as it stands, for an exercise written down after the fact. */
  readonly onLogAll: () => void;
  readonly onPick: (weightKg: number, reps: number) => void;
  readonly onNotes: (notes: string) => void;
  readonly onRemove: () => void;
  readonly onClose: () => void;
};

/**
 * One exercise in full, over the ledger so that it is where it was on the way back: each set across the last sessions
 * and today, the trend of its estimated max, and the weights to use.
 */
export const ExerciseDetail = ({
  plan,
  bodyweightKg,
  head,
  next,
  actionsFor,
  onAddSet,
  onLogAll,
  onPick,
  onNotes,
  onRemove,
  onClose,
}: Props) => {
  const { entry, exercise, rows, past, trend, bestKg, lastBestKg } = plan;
  const dialog = useRef<HTMLDialogElement>(null);
  const [notes, setNotes] = useState(entry.notes);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const timed = exercise.measure === "seconds";
  const recent = past.slice(-SESSIONS);
  const columns = Math.max(1, recent.length);
  const numbers = setNumbers(rows);
  const planned = nextPlanned(rows);
  const left = rows.filter((row) => row.kind === "planned").length;
  const { fit, points } = trend;

  return (
    <dialog ref={dialog} className="sheet detail" aria-label={exercise.name} onClose={onClose}>
      {/* Focusable, so that opening the dialog focuses this rather than drawing a ring on its first button. */}
      <div className="detail-body" tabIndex={-1}>
        {head}
        <header className="detail-title">
          <h2>{exercise.name}</h2>
          <Link href={`/exercises/${exercise.id}`}>All sessions</Link>
        </header>
        <div className={columns === SESSIONS ? "matrix full" : "matrix"} style={{ "--past": columns } as CSSProperties}>
          <div className="set-row caption" aria-hidden="true">
            <span />
            <span>#</span>
            {recent.length === 0 ? (
              <span>Last</span>
            ) : (
              recent.map(({ workout }) => <span key={workout.id}>{formatShortDay(workout.date)}</span>)
            )}
            <span>{exercise.bodyweight ? "+kg" : "kg"}</span>
            <span>{timed ? "secs" : "reps"}</span>
            <span>RPE</span>
            <span>log</span>
          </div>
          <ol className="set-rows">
            {rows.map((row, at) => (
              <SetRow
                key={row.index}
                row={row}
                number={numbers[at] ?? ""}
                exercise={exercise}
                past={recent.length === 0 ? [null] : recent.map(({ sets }) => sets[row.index] ?? null)}
                next={row.index === next}
                outcome={null}
                {...actionsFor(row.index)}
              />
            ))}
          </ol>
          {!timed && (
            <>
              <div className="set-row total numeric">
                <span>e1RM</span>
                {recent.length === 0 && <span />}
                {recent.map(({ workout, sets }) => {
                  const best = bestEstimate(sets);
                  return <span key={workout.id}>{best === null ? "–" : formatKg(best.maxKg)}</span>;
                })}
                <strong>
                  {bestKg === null ? "–" : formatKg(bestKg)}
                  {bestKg !== null && lastBestKg !== null && ` ${formatChange(bestKg - lastBestKg)}`}
                </strong>
              </div>
              <div className="set-row total numeric">
                <span>Σ kg</span>
                {recent.length === 0 && <span />}
                {recent.map(({ workout, sets }) => (
                  <span key={workout.id}>{Math.round(tonnage(sets))}</span>
                ))}
                <strong>{Math.round(tonnage(entry.sets))}</strong>
              </div>
            </>
          )}
        </div>
        <div className="detail-actions">
          <button type="button" className="text-button" onClick={onAddSet}>
            + set
          </button>
          {left > 1 && (
            <button type="button" className="text-button" onClick={onLogAll}>
              Log all {left}
            </button>
          )}
        </div>

        {!timed && points.length > 1 && (
          <section className="detail-block">
            <header className="detail-heading">
              <h3>Estimated max, {DEFAULT_WINDOW.weeks} weeks</h3>
              {fit !== null && (
                <span className="numeric">
                  {formatKg(fit.at(0))} ± {formatKg(fit.confidenceHalfWidth(0))} {formatChange(fit.slope)}/wk
                </span>
              )}
            </header>
            <TrendChart trend={trend} exercise={exercise} weeks={DEFAULT_WINDOW.weeks} />
          </section>
        )}
        {!timed && (
          <LoadTable
            exercise={exercise}
            bodyweightKg={bodyweightKg}
            bases={[
              { label: "Trend", maxKg: fit?.at(0) ?? null },
              { label: "Last", maxKg: lastBestKg },
              { label: "Today", maxKg: bestKg },
            ]}
            next={planned?.values ?? null}
            onPick={onPick}
          />
        )}

        <div className="fields">
          <label>
            <span>Note</span>
            <input
              value={notes}
              placeholder="–"
              aria-label={`Notes on ${exercise.name}`}
              maxLength={10_000}
              onChange={(event) => setNotes(event.target.value)}
              onBlur={() => notes !== entry.notes && onNotes(notes)}
            />
          </label>
        </div>
        <button type="button" className="text-button danger" onClick={onRemove}>
          Delete exercise
        </button>
      </div>
    </dialog>
  );
};
