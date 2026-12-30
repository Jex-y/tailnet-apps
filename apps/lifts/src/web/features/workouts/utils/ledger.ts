import type { Exercise } from "../../../../contract";
import { type EntryDetail, type LoggedSet, type Session, sessionsOf, type WorkoutDetail } from "../../../../log";
import { bestEstimate, estimatedMax, isRecord, isWorkSet } from "../../../../strength";
import { DEFAULT_WINDOW, type Trend, trend, trendOver } from "../../../../trend";
import type { Intents } from "./keptIntents";
import { asLogged, firstSet, type Intent, NO_INTENT, openRows, type Row } from "./plan";

/** One exercise of a workout, with all it is shown against. */
export type EntryPlan = {
  readonly id: string;
  readonly entry: EntryDetail;
  readonly exercise: Exercise;
  readonly rows: readonly Row[];
  readonly intent: Intent;
  /** The sessions before this one, oldest first. */
  readonly past: readonly Session[];
  /** Last session's sets. */
  readonly lastTime: readonly LoggedSet[];
  readonly lastBestKg: number | null;
  /** This session's best so far. */
  readonly bestKg: number | null;
  /** The line of the sessions before this one as it reaches its day, so it holds still as sets are logged. */
  readonly trend: Trend;
};

/**
 * A workout's exercises laid out against the sessions before it. Under way, each has last session's sets to do again;
 * over, each has only what was done, until something is added.
 */
export const entryPlans = (
  workout: WorkoutDetail,
  workouts: readonly WorkoutDetail[],
  intents: Intents,
): EntryPlan[] => {
  const others = workouts.filter((other) => other.id !== workout.id && other.date <= workout.date);
  return workout.entries.map((entry) => {
    const { exercise, sets } = entry;
    const past = sessionsOf(others, entry.exerciseId);
    const lastTime = past.at(-1)?.sets ?? [];
    const intent = intents.get(entry.id) ?? (workout.finishedAt === null ? NO_INTENT : asLogged(sets, lastTime));
    const before = trendOver(trend(past), workout.date, DEFAULT_WINDOW.weeks);
    const withThis = trendOver(trend([...past, { workout, sets }]), workout.date, DEFAULT_WINDOW.weeks);
    return {
      id: entry.id,
      entry,
      exercise,
      rows: openRows(sets, lastTime, intent, firstSet(exercise)),
      intent,
      past,
      lastTime,
      lastBestKg: bestEstimate(lastTime)?.maxKg ?? null,
      bestKg: bestEstimate(sets)?.maxKg ?? null,
      trend: { ...withThis, fit: before.fit },
    };
  });
};

/** What a row's set came to against the sessions before it; nothing while it is still to do. */
export const outcomeOf = (row: Row, { past, lastBestKg }: EntryPlan) => {
  const maxKg = row.kind === "logged" && isWorkSet(row.set) ? estimatedMax(row.set) : null;
  return {
    maxKg,
    changeKg: maxKg === null || lastBestKg === null ? null : maxKg - lastBestKg,
    record:
      row.kind === "logged" &&
      isRecord(
        row.set,
        past.flatMap((session) => session.sets),
      ),
  };
};
