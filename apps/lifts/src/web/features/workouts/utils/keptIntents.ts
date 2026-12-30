import { z } from "zod";
import { LiftSet } from "../../../../contract";
import type { Intent } from "./plan";

export type Intents = ReadonlyMap<string, Intent>;

const Index = z.number().int().nonnegative();
const { weightKg, reps, seconds, rpe, kind } = LiftSet.shape;
const Values = z.object({ weightKg, reps, seconds, rpe, kind });
const Kept = z.object({
  workoutId: z.string(),
  entries: z.array(
    z.tuple([
      z.string(),
      z.object({
        extra: z.number().int(),
        changes: z.array(z.tuple([Index, Values])),
        removed: z.array(Index),
      }),
    ]),
  ),
});

/** What was said about a workout's sets still to do, by exercise, as text to keep on the device. */
export const writeIntents = (workoutId: string, intents: Intents): string =>
  JSON.stringify({
    workoutId,
    entries: [...intents].map(([id, { extra, changes, removed }]) => [
      id,
      { extra, changes: [...changes], removed: [...removed] },
    ]),
  } satisfies z.input<typeof Kept>);

/** The intents kept for a workout; none when what was kept is another's or cannot be read. */
export const readIntents = (workoutId: string, kept: string | null): Intents => {
  try {
    const parsed = Kept.safeParse(JSON.parse(kept ?? "null"));
    return parsed.success && parsed.data.workoutId === workoutId
      ? new Map(
          parsed.data.entries.map(([id, { extra, changes, removed }]) => [
            id,
            { extra, changes: new Map(changes), removed: new Set(removed) },
          ]),
        )
      : new Map();
  } catch {
    return new Map();
  }
};
