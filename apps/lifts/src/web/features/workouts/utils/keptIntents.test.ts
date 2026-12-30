import { describe, expect, test } from "bun:test";
import { readIntents, writeIntents } from "./keptIntents";
import { NO_INTENT, withoutRow, withRow } from "./plan";

const values = { weightKg: 142.5, reps: 5, seconds: null, rpe: 8.5, kind: "work" as const };
const intents = new Map([
  ["squat", withRow(withoutRow({ ...NO_INTENT, extra: -1 }, 2), 1, values)],
  ["bench", NO_INTENT],
]);

describe("readIntents", () => {
  test("gives back what was written for the same workout", () => {
    expect(readIntents("today", writeIntents("today", intents))).toEqual(intents);
  });

  test("leaves another workout's behind", () => {
    expect(readIntents("tomorrow", writeIntents("today", intents)).size).toBe(0);
  });

  test("starts afresh from nothing or from what it cannot read", () => {
    expect(readIntents("today", null).size).toBe(0);
    expect(readIntents("today", "{").size).toBe(0);
    expect(readIntents("today", '{"workoutId":"today","entries":[["squat",{"extra":"x"}]]}').size).toBe(0);
  });
});
