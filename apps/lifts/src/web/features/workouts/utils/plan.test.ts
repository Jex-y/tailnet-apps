import { describe, expect, test } from "bun:test";
import type { LoggedSet, WorkoutDetail } from "../../../../log";
import {
  asLogged,
  firstSet,
  lastSession,
  NO_INTENT,
  openRows,
  plannedFrom,
  type Row,
  startingPoints,
  valuesOf,
  withChange,
  withoutRow,
  withRow,
  withSet,
} from "./plan";

const exercise = (id: string) => ({
  id,
  name: id,
  lift: null,
  weightStepKg: 2.5,
  measure: "reps" as const,
  bodyweight: false,
});

const FIRST = firstSet(exercise("squat"));

const set = (weightKg: number, reps: number, fields: Partial<LoggedSet> = {}): LoggedSet => ({
  id: `${weightKg}x${reps}@${fields.position ?? 0}`,
  entryId: "entry",
  position: 0,
  weightKg,
  loadKg: weightKg,
  reps,
  seconds: null,
  rpe: 8,
  kind: "work",
  loggedAt: "2026-10-01T18:00:00.000Z",
  ...fields,
});

const workout = (id: string, date: string, trained: Record<string, LoggedSet[]>, finished = true): WorkoutDetail => ({
  id,
  date,
  name: null,
  finishedAt: finished ? `${date}T19:00:00.000Z` : null,
  notes: "",
  bodyweightKg: null,
  entries: Object.entries(trained).map(([name, sets], position) => ({
    id: `${id}-${name}`,
    workoutId: id,
    exerciseId: name,
    position,
    notes: "",
    exercise: exercise(name),
    sets,
  })),
});

const brief = (rows: readonly Row[]) =>
  rows.map((row) =>
    row.kind === "logged"
      ? `done ${row.set.weightKg}x${row.set.reps ?? `${row.set.seconds}s`}`
      : `${row.values.kind === "warmup" ? "warm " : ""}${row.values.weightKg}x${row.values.reps ?? `${row.values.seconds}s`}`,
  );

const lastTime = [
  set(60, 5, { kind: "warmup", position: 0 }),
  set(140, 5, { position: 1 }),
  set(140, 5, { position: 2 }),
  set(140, 4, { position: 3, rpe: 9.5 }),
];

describe("lastSession", () => {
  const history = [
    workout("a", "2026-09-17", { squat: [set(130, 5)] }),
    workout("b", "2026-09-24", { squat: [set(135, 5)] }),
    workout("c", "2026-10-01", { squat: [] }),
    workout("d", "2026-10-08", { squat: [set(150, 1)] }),
  ];

  test("finds the latest earlier workout that trained the exercise", () => {
    expect(lastSession(history, { id: "c", date: "2026-10-01" }, "squat")?.workout.id).toBe("b");
    expect(lastSession(history, { id: "a", date: "2026-09-17" }, "squat")).toBeNull();
    expect(lastSession(history, { id: "c", date: "2026-10-01" }, "bench")).toBeNull();
  });
});

describe("openRows", () => {
  test("lays out last session's sets to do again, each without its RPE", () => {
    const rows = openRows([], lastTime, NO_INTENT, FIRST);

    expect(brief(rows)).toEqual(["warm 60x5", "140x5", "140x5", "140x4"]);
    expect(rows.every((row) => row.kind === "planned" && row.values.rpe === null)).toBe(true);
    expect(rows.map((row) => row.previous)).toEqual(lastTime);
  });

  test("offers one set from the empty bar when the exercise is new", () => {
    expect(brief(openRows([], [], NO_INTENT, FIRST))).toEqual(["20x5"]);
  });

  test("offers bodyweight alone, or half a minute, for a new bodyweight or timed exercise", () => {
    const hang = firstSet({ measure: "seconds", bodyweight: true });
    expect(brief(openRows([], [], NO_INTENT, firstSet({ measure: "reps", bodyweight: true })))).toEqual(["0x5"]);
    expect(brief(openRows([], [], NO_INTENT, hang))).toEqual(["0x30s"]);
  });

  test("makes good a missed timed set, as a missed rep", () => {
    const missed = set(40, 0, { reps: null, seconds: 0 });
    expect(brief(openRows([], [missed], NO_INTENT, FIRST))).toEqual(["40x1s"]);
  });

  test("keeps sets done where they were logged, with the rest still to do around them", () => {
    const done = [set(60, 5, { kind: "warmup", position: 0 }), set(145, 5, { position: 2 })];

    expect(brief(openRows(done, lastTime, NO_INTENT, FIRST))).toEqual(["done 60x5", "140x5", "done 145x5", "145x4"]);
  });

  test("moves the sets to do along with a set done at a new weight, and only those that shared its old one", () => {
    const done = [set(60, 5, { kind: "warmup", position: 0 }), set(142.5, 5, { position: 1 })];

    expect(brief(openRows(done, lastTime, NO_INTENT, FIRST))).toEqual([
      "done 60x5",
      "done 142.5x5",
      "142.5x5",
      "142.5x4",
    ]);
    expect(brief(openRows([set(70, 5, { kind: "warmup", position: 0 })], lastTime, NO_INTENT, FIRST))).toEqual([
      "done 70x5",
      "140x5",
      "140x5",
      "140x4",
    ]);
  });

  test("gives sets logged at the same place a row each", () => {
    const done = [set(100, 5, { id: "a", position: 0 }), set(105, 5, { id: "b", position: 0 })];

    expect(brief(openRows(done, [], NO_INTENT, FIRST))).toEqual(["done 100x5", "done 105x5"]);
  });

  test("adds sets beyond last session's as repeats of the row above", () => {
    const rows = openRows([set(150, 3, { position: 0 })], [set(140, 5)], { ...NO_INTENT, extra: 2 }, FIRST);

    expect(brief(rows)).toEqual(["done 150x3", "150x3", "150x3"]);
  });
});

describe("withChange", () => {
  test("carries a new weight down the matching sets still to do, leaving warm-ups and sets done alone", () => {
    const done = [set(140, 5, { position: 1 })];
    const rows = openRows(done, lastTime, NO_INTENT, FIRST);

    const raised = withChange(rows, NO_INTENT, 2, { weightKg: 142.5 });

    expect(brief(openRows(done, lastTime, raised, FIRST))).toEqual(["warm 60x5", "done 140x5", "142.5x5", "142.5x4"]);
  });

  test("carries reps only to sets that had the same count", () => {
    const rows = openRows([], lastTime, NO_INTENT, FIRST);

    const fewer = withChange(rows, NO_INTENT, 1, { reps: 3 });

    expect(brief(openRows([], lastTime, fewer, FIRST))).toEqual(["warm 60x5", "140x3", "140x3", "140x4"]);
  });

  test("carries a new time down the sets that were held as long", () => {
    const held = [30, 30, 20].map((seconds, position) => set(20, 0, { reps: null, seconds, position }));
    const rows = openRows([], held, NO_INTENT, FIRST);

    const longer = withChange(rows, NO_INTENT, 0, { seconds: 45 });

    expect(brief(openRows([], held, longer, FIRST))).toEqual(["20x45s", "20x45s", "20x20s"]);
  });
});

describe("plannedFrom", () => {
  test("logs the rest as planned, carrying what was typed for the first and its RPE to the work sets", () => {
    const rows = openRows([], lastTime, NO_INTENT, FIRST);
    const typed = { weightKg: 142.5, reps: 5, seconds: null, rpe: 8, kind: "work" as const };

    const logged = plannedFrom(rows, NO_INTENT, 1, typed);

    expect(
      logged.map(({ position, values }) => `${position}: ${values.weightKg}x${values.reps} @${values.rpe}`),
    ).toEqual(["1: 142.5x5 @8", "2: 142.5x5 @8", "3: 142.5x4 @8"]);
  });

  test("keeps an RPE already typed for a later set", () => {
    const rows = openRows([], lastTime, NO_INTENT, FIRST);
    const intent = withChange(rows, NO_INTENT, 3, { rpe: 9.5 });
    const first = { weightKg: 140, reps: 5, seconds: null, rpe: 8, kind: "work" as const };

    const logged = plannedFrom(openRows([], lastTime, intent, FIRST), intent, 1, first);

    expect(logged.map(({ values }) => values.rpe)).toEqual([8, 8, 9.5]);
  });

  test("leaves warm-ups without an RPE and skips sets already done", () => {
    const rows = openRows([set(60, 5, { kind: "warmup", position: 0 })], lastTime, NO_INTENT, FIRST);
    const warm = plannedFrom(openRows([], lastTime, NO_INTENT, FIRST), NO_INTENT, 0, {
      weightKg: 60,
      reps: 5,
      seconds: null,
      rpe: null,
      kind: "warmup",
    });

    expect(
      plannedFrom(rows, NO_INTENT, 0, { weightKg: 140, reps: 5, seconds: null, rpe: 7, kind: "work" }),
    ).toHaveLength(3);
    expect(warm.map(({ values }) => values.rpe)).toEqual([null, null, null, null]);
  });
});

describe("withoutRow", () => {
  test("drops a set still to do, leaving the rows below in their places", () => {
    const rows = openRows([], lastTime, withoutRow(NO_INTENT, 1), FIRST);

    expect(brief(rows)).toEqual(["warm 60x5", "140x5", "140x4"]);
    expect(rows.map((row) => row.index)).toEqual([0, 2, 3]);
    expect(rows[1]?.previous).toBe(lastTime[2] ?? null);
  });

  test("keeps a set deleted from the log from coming back as one to do", () => {
    expect(brief(openRows([], lastTime, withoutRow(NO_INTENT, 3), FIRST))).toEqual(["warm 60x5", "140x5", "140x5"]);
  });

  test("can leave an exercise with nothing in it", () => {
    expect(openRows([], [], withoutRow(NO_INTENT, 0), FIRST)).toEqual([]);
  });

  test("never hides a set that is logged", () => {
    expect(brief(openRows([set(150, 3)], [], withoutRow(NO_INTENT, 0), FIRST))).toEqual(["done 150x3"]);
  });
});

describe("withRow", () => {
  test("puts a deleted row back as it was", () => {
    const typed = { weightKg: 145, reps: 3, seconds: null, rpe: 9, kind: "work" as const };

    const rows = openRows([], lastTime, withRow(withoutRow(NO_INTENT, 2), 2, typed), FIRST);

    expect(brief(rows)).toEqual(["warm 60x5", "140x5", "145x3", "140x4"]);
    expect(rows[2] && valuesOf(rows[2]).rpe).toBe(9);
  });
});

describe("withSet", () => {
  const add = (logged: readonly LoggedSet[], last: readonly LoggedSet[], intent = NO_INTENT) =>
    withSet(openRows(logged, last, intent, FIRST), intent, last);

  test("adds a set below the last, repeating it", () => {
    expect(brief(openRows([], lastTime, add([], lastTime), FIRST))).toEqual([
      "warm 60x5",
      "140x5",
      "140x5",
      "140x4",
      "140x4",
    ]);
  });

  test("adds one set, not every one deleted, and keeps the gaps above it", () => {
    const cut = withoutRow(withoutRow(withoutRow(NO_INTENT, 1), 2), 3);

    expect(brief(openRows([], lastTime, add([], lastTime, cut), FIRST))).toEqual(["warm 60x5", "140x5"]);
    expect(brief(openRows([], lastTime, add([], lastTime, withoutRow(NO_INTENT, 1)), FIRST))).toEqual([
      "warm 60x5",
      "140x5",
      "140x4",
      "140x4",
    ]);
  });

  test("starts afresh where a changed set was deleted", () => {
    const changed = withChange(openRows([], lastTime, NO_INTENT, FIRST), NO_INTENT, 3, { weightKg: 200 });

    expect(brief(openRows([], lastTime, add([], lastTime, withoutRow(changed, 3)), FIRST)).at(-1)).toBe("140x4");
  });

  test("gives an exercise emptied of sets its first again", () => {
    expect(brief(openRows([], [], add([], [], withoutRow(NO_INTENT, 0)), FIRST))).toEqual(["20x5"]);
  });
});

describe("asLogged", () => {
  test("shows only the sets done, in order, each against the set in its place last session", () => {
    const done = [set(145, 5, { position: 2 }), set(60, 5, { position: 0 })];

    const rows = openRows(done, lastTime, asLogged(done, lastTime), FIRST);

    expect(brief(rows)).toEqual(["done 60x5", "done 145x5"]);
    expect(rows[1]?.previous).toBe(lastTime[2] ?? null);
  });

  test("shows nothing for an exercise with nothing logged", () => {
    expect(openRows([], lastTime, asLogged([], lastTime), FIRST)).toEqual([]);
    expect(openRows([], [], asLogged([], []), FIRST)).toEqual([]);
  });

  test("takes one more set at a time", () => {
    const done = [set(60, 5, { kind: "warmup", position: 0 }), set(145, 5, { position: 1 })];
    const intent = asLogged(done, lastTime);

    const more = withSet(openRows(done, lastTime, intent, FIRST), intent, lastTime);

    expect(brief(openRows(done, lastTime, more, FIRST))).toEqual(["done 60x5", "done 145x5", "145x5"]);
  });
});

describe("startingPoints", () => {
  test("offers the latest finished workout of each distinct line-up of exercises actually trained", () => {
    const history = [
      workout("a", "2026-09-21", { squat: [set(1, 1)], bench: [set(1, 1)] }),
      workout("b", "2026-09-24", { deadlift: [set(1, 1)] }),
      workout("c", "2026-09-28", { squat: [set(1, 1)], bench: [set(1, 1)], row: [] }),
      workout("d", "2026-10-01", { deadlift: [set(1, 1)] }, false),
      workout("e", "2026-10-01", { press: [] }),
    ];

    expect(startingPoints(history, 3).map((each) => each.id)).toEqual(["c", "b"]);
    expect(startingPoints(history, 1).map((each) => each.id)).toEqual(["c"]);
  });
});

describe("valuesOf", () => {
  test("takes a logged set's values without its identity, so they can be logged afresh", () => {
    const logged = set(100, 5, { position: 3 });
    expect(valuesOf({ kind: "logged", index: 3, set: logged, previous: null })).toEqual({
      weightKg: 100,
      reps: 5,
      seconds: null,
      rpe: 8,
      kind: "work",
    });
  });
});
