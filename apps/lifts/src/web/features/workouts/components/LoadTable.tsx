import { useState } from "react";
import type { Exercise } from "../../../../contract";
import { formatKg } from "../../../utils/format";
import { LOAD_REPS, loadTable, rpeInTable } from "../utils/load";
import type { SetValues } from "../utils/plan";

type Props = {
  readonly exercise: Exercise;
  readonly bodyweightKg: number | null;
  /** The maxes the weights can be worked out from, by name; those not known are left out. */
  readonly bases: readonly { readonly label: string; readonly maxKg: number | null }[];
  /** The set to do next, which a weight tapped goes into. */
  readonly next: SetValues | null;
  readonly onPick: (weightKg: number, reps: number) => void;
};

/** What to put on the bar for each rep count at each RPE. Tapping a weight plans the next set at it. */
export const LoadTable = ({ exercise, bodyweightKg, bases, next, onPick }: Props) => {
  const [chosen, setChosen] = useState<string | null>(null);
  const known = bases.flatMap(({ label, maxKg }) => (maxKg === null ? [] : [{ label, maxKg }]));
  const basis = known.find(({ label }) => label === chosen) ?? known[0];
  if (basis === undefined || (exercise.bodyweight && bodyweightKg === null)) {
    return null;
  }
  const table = loadTable(basis.maxKg, exercise, bodyweightKg);
  const planned = next === null ? null : rpeInTable(table, next.weightKg, next.reps);

  return (
    <section className="detail-block">
      <header className="detail-heading">
        <h3>Load, {exercise.bodyweight ? "+kg" : "kg"}</h3>
        <fieldset className="bases numeric">
          <legend className="visually-hidden">Worked out from</legend>
          {known.map(({ label, maxKg }) => (
            <label key={label}>
              <input
                type="radio"
                name="load-basis"
                className="visually-hidden"
                checked={label === basis.label}
                onChange={() => setChosen(label)}
              />
              {label} {formatKg(maxKg)}
            </label>
          ))}
        </fieldset>
      </header>
      <table className="loads numeric">
        <thead>
          <tr>
            <th scope="col">RPE</th>
            {LOAD_REPS.map((reps) => (
              <th key={reps} scope="col">
                {reps}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.map(({ rpe, weights }) => (
            <tr key={rpe}>
              <th scope="row">{rpe}</th>
              {LOAD_REPS.map((reps, column) => {
                const weightKg = weights[column] ?? null;
                return (
                  <td key={reps}>
                    <button
                      type="button"
                      disabled={next === null || weightKg === null}
                      aria-pressed={rpe === planned && reps === next?.reps}
                      aria-label={`${weightKg} kilograms for ${reps} at RPE ${rpe}`}
                      onClick={() => weightKg !== null && onPick(weightKg, reps)}
                    >
                      {weightKg ?? "–"}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};
