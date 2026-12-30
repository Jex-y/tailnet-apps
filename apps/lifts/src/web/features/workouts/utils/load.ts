import type { Exercise } from "../../../../contract";
import { resolveLoad } from "../../../../program";

/** The rep counts and efforts most sets are done at. */
export const LOAD_REPS = [1, 2, 3, 4, 5, 6, 8, 10] as const;
export const LOAD_RPES = [10, 9.5, 9, 8.5, 8, 7.5, 7] as const;

export type LoadRow = {
  readonly rpe: number;
  /** The weight for each of {@link LOAD_REPS}; `null` where none can be worked out. */
  readonly weights: readonly (number | null)[];
};

/**
 * The weight to put on for each rep count at each RPE, given a max: the RPE chart's share of it, less bodyweight for
 * an exercise whose load includes it, rounded down to a weight that can be loaded.
 */
export const loadTable = (
  maxKg: number,
  { bodyweight, weightStepKg }: Pick<Exercise, "bodyweight" | "weightStepKg">,
  bodyweightKg: number | null,
): LoadRow[] =>
  LOAD_RPES.map((rpe) => ({
    rpe,
    weights: LOAD_REPS.map((reps) =>
      resolveLoad({ kind: "rpe", rpe }, reps, {
        trainingMaxKg: null,
        maxKg,
        weightStepKg,
        bodyweightKg: bodyweight ? bodyweightKg : 0,
      }),
    ),
  }));

/** The RPE a set comes to in the table: the lowest that calls for its weight at its reps, or `null` if none does. */
export const rpeInTable = (table: readonly LoadRow[], weightKg: number, reps: number | null): number | null => {
  const column = (LOAD_REPS as readonly (number | null)[]).indexOf(reps);
  return table.findLast((row) => column >= 0 && row.weights[column] === weightKg)?.rpe ?? null;
};
