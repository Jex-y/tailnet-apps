import { type Row, valuesOf } from "./plan";

/** How long a rest is meant to last, for the bar that fills while resting. */
export const REST_TARGET_MS = 3 * 60_000;

/** How each row is numbered: warm-ups W1, W2 and work sets 1, 2, 3, each counted among themselves. */
export const setNumbers = (rows: readonly Row[]): string[] => {
  const counts = { warmup: 0, work: 0 };
  return rows.map((row) => {
    const { kind } = valuesOf(row);
    counts[kind] += 1;
    return kind === "warmup" ? `W${counts.warmup}` : String(counts.work);
  });
};

/** The first set still to do. */
export const nextPlanned = (rows: readonly Row[]): Extract<Row, { kind: "planned" }> | null =>
  rows.find((row) => row.kind === "planned") ?? null;

type Rowed = { readonly id: string; readonly rows: readonly Row[] };

/**
 * The exercise whose next set is up: the one `chosen` by working on it, while it has a set still to do, else the first
 * that has. `null` once everything is done.
 */
export const nextUp = <P extends Rowed>(plans: readonly P[], chosen: string | null): P | null => {
  const open = plans.filter((plan) => nextPlanned(plan.rows) !== null);
  return open.find((plan) => plan.id === chosen) ?? open[0] ?? null;
};
