import { describe, expect, test } from "bun:test";
import { LOAD_REPS, loadTable, rpeInTable } from "./load";

const barbell = { bodyweight: false, weightStepKg: 2.5 };
const weightAt = (table: ReturnType<typeof loadTable>, rpe: number, reps: (typeof LOAD_REPS)[number]) =>
  table.find((row) => row.rpe === rpe)?.weights[LOAD_REPS.indexOf(reps)];

describe("loadTable", () => {
  test("takes the RPE chart's share of the max, rounded down to the weight step", () => {
    const table = loadTable(200, barbell, null);

    expect(weightAt(table, 10, 1)).toBe(200);
    // 200 × 0.811 = 162.2
    expect(weightAt(table, 8, 5)).toBe(160);
    expect(weightAt(loadTable(200, { ...barbell, weightStepKg: 1 }, null), 8, 5)).toBe(162);
  });

  test("gives the weight added on top of bodyweight, never less than none", () => {
    const pullUp = { bodyweight: true, weightStepKg: 2.5 };

    // 120 × 0.863 = 103.56, less 80
    expect(weightAt(loadTable(120, pullUp, 80), 10, 5)).toBe(22.5);
    expect(weightAt(loadTable(90, pullUp, 80), 7, 10)).toBe(0);
    expect(weightAt(loadTable(120, pullUp, null), 10, 5)).toBeNull();
  });
});

describe("rpeInTable", () => {
  const table = loadTable(200, barbell, null);

  test("finds the effort a planned set comes to", () => {
    expect(rpeInTable(table, 160, 5)).toBe(8);
  });

  test("is none for a weight or a rep count the table does not hold", () => {
    expect(rpeInTable(table, 100, 5)).toBeNull();
    expect(rpeInTable(table, 160, 7)).toBeNull();
    expect(rpeInTable(table, 160, null)).toBeNull();
  });
});
