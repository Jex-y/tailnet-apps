import { describe, expect, test } from "bun:test";
import type { Row } from "./plan";
import { nextPlanned, nextUp, setNumbers } from "./session";

const logged = (index: number): Row => ({
  kind: "logged",
  index,
  set: {
    id: `set-${index}`,
    entryId: "entry",
    position: index,
    weightKg: 100,
    loadKg: 100,
    reps: 5,
    seconds: null,
    rpe: 8,
    kind: "work",
    loggedAt: "2026-11-16T18:00:00.000Z",
  },
  previous: null,
});
const planned = (index: number): Row => ({
  kind: "planned",
  index,
  values: { weightKg: 100, reps: 5, seconds: null, rpe: null, kind: "work" },
  previous: null,
});

describe("nextUp", () => {
  const plans = [
    { id: "squat", rows: [logged(0), logged(1)] },
    { id: "rdl", rows: [logged(0), planned(1)] },
    { id: "press", rows: [planned(0)] },
  ];

  test("is the first exercise with a set still to do", () => {
    expect(nextUp(plans, null)?.id).toBe("rdl");
    expect(nextPlanned(plans[1]?.rows ?? [])?.index).toBe(1);
  });

  test("is the one being worked on while it has a set still to do", () => {
    expect(nextUp(plans, "press")?.id).toBe("press");
    expect(nextUp(plans, "squat")?.id).toBe("rdl");
    expect(nextUp(plans, "gone")?.id).toBe("rdl");
  });

  test("is none once everything is done", () => {
    expect(nextUp(plans.slice(0, 1), null)).toBeNull();
    expect(nextUp([], null)).toBeNull();
  });
});

describe("setNumbers", () => {
  test("counts warm-ups and work sets among themselves, whatever rows were deleted between them", () => {
    const warmup = (index: number): Row => ({
      kind: "planned",
      index,
      values: { weightKg: 60, reps: 5, seconds: null, rpe: null, kind: "warmup" },
      previous: null,
    });

    expect(setNumbers([warmup(0), warmup(1), logged(3), planned(5)])).toEqual(["W1", "W2", "1", "2"]);
  });
});
