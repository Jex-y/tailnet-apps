import { useRef, useState } from "react";
import type { Exercise } from "../../../../contract";
import { describeCount, type LoggedSet } from "../../../../log";
import { Icon } from "../../../components/Icon";
import { formatChange, formatKg } from "../../../utils/format";
import { DECIMAL, type Draft, draftOf, FIELDS, type Field, type Figures, fieldOf, parseDraft } from "../utils/draft";
import { type Row, valuesOf } from "../utils/plan";

/** What a set done came to. */
export type Outcome = {
  /** The one-rep max it implies. */
  readonly maxKg: number | null;
  /** That against the best of last session. */
  readonly changeKg: number | null;
  readonly record: boolean;
};

/** What can be done to the row, whichever way it is laid out. */
export type RowActions = {
  readonly onFigures: (figures: Partial<Figures>) => void;
  /** Between a warm-up and a work set. */
  readonly onKind: () => void;
  /** Logs a set still to do, or makes one logged a set to do again. */
  readonly onLog: () => void;
  readonly onDelete: () => void;
};

type Props = RowActions & {
  readonly row: Row;
  /** As it is counted: `W1` or `2`. */
  readonly number: string;
  readonly exercise: Exercise;
  /** The sets done in its place in past sessions, a column each. */
  readonly past: readonly (LoggedSet | null)[];
  /** Whether it is the set to do next. */
  readonly next: boolean;
  /** `null` to leave its columns out. */
  readonly outcome: Outcome | null;
};

const Past = ({ set }: { readonly set: LoggedSet | null }) =>
  set === null ? (
    <span className="set-past">–</span>
  ) : (
    <span className="set-past">
      <span>{formatKg(set.weightKg)}</span>
      <span>
        ×{describeCount(set)}
        {set.rpe !== null && `@${set.rpe}`}
      </span>
    </span>
  );

/**
 * A set as a row of a table, typed into where it stands on the system keyboard. A figure is taken once its field is
 * left; one emptied goes back to what it was, and one the log cannot hold stays, marked, until it is put right.
 */
export const SetRow = ({ row, number, exercise, past, next, outcome, onFigures, onKind, onLog, onDelete }: Props) => {
  const [typed, setTyped] = useState<Partial<Draft>>({});
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({});
  const values = valuesOf(row);
  const done = row.kind === "logged";
  const saved = draftOf(values);
  const timed = exercise.measure === "seconds";
  const name = `${exercise.name} ${number}`;
  const labels: Record<Field, string> = {
    weightKg: exercise.bodyweight ? "kilograms added" : "kilograms",
    count: timed ? "seconds" : "reps",
    rpe: "RPE",
  };

  const invalidIn = (draft: Partial<Draft>): readonly Field[] => {
    const parsed = parseDraft({ ...saved, ...draft }, exercise.measure);
    return parsed.ok ? [] : parsed.invalid;
  };
  const leave = (field: Field) => {
    const text = typed[field];
    if (text === undefined) {
      return;
    }
    const { [field]: _, ...rest } = typed;
    const emptied = field !== "rpe" && text.trim() === "";
    const parsed = parseDraft({ ...saved, [field]: text }, exercise.measure);
    if (!emptied && !parsed.ok) {
      return;
    }
    setTyped(rest);
    if (!emptied && parsed.ok && draftOf(parsed.values)[field] !== saved[field]) {
      onFigures(fieldOf(field, parsed.values));
    }
  };
  const log = () => {
    const [wrong] = done ? [] : invalidIn(typed);
    if (wrong === undefined) {
      onLog();
    } else {
      inputs.current[wrong]?.focus();
    }
  };

  return (
    <li className={["set-row numeric", done ? "done" : "to-do", values.kind, next ? "next" : ""].join(" ").trim()}>
      <button type="button" className="set-delete" aria-label={`Delete ${name}`} onClick={onDelete}>
        <Icon name="close" />
      </button>
      <button
        type="button"
        className="set-number"
        aria-label={`${name}: ${values.kind === "warmup" ? "make it a work set" : "make it a warm-up"}`}
        onClick={onKind}
      >
        {number}
      </button>
      {past.map((set, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a column is its place
        <Past key={at} set={set} />
      ))}
      {FIELDS.map((field) => (
        <label key={field} className={`set-figure ${field}`}>
          {field === "weightKg" && exercise.bodyweight && <span className="set-unit">+</span>}
          <input
            ref={(input) => {
              inputs.current[field] = input;
            }}
            inputMode={DECIMAL[field] ? "decimal" : "numeric"}
            enterKeyHint="done"
            autoComplete="off"
            maxLength={7}
            value={typed[field] ?? saved[field]}
            placeholder="–"
            aria-label={`${name} ${labels[field]}`}
            aria-invalid={typed[field] !== undefined && invalidIn({ [field]: typed[field] }).includes(field)}
            // Typing replaces what the field held, so a new weight never needs clearing first.
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setTyped({ ...typed, [field]: event.target.value })}
            onBlur={() => leave(field)}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          />
          {field === "count" && timed && <span className="set-unit">s</span>}
        </label>
      ))}
      {outcome !== null && (
        <>
          <span className="set-max">{outcome.maxKg === null ? "" : formatKg(outcome.maxKg)}</span>
          <span className={outcome.changeKg !== null && outcome.changeKg > 0 ? "set-change up" : "set-change"}>
            {outcome.record ? (
              <span className="pr">PR</span>
            ) : outcome.changeKg === null ? (
              ""
            ) : (
              formatChange(outcome.changeKg)
            )}
          </span>
        </>
      )}
      <button type="button" className="set-log" aria-pressed={done} aria-label={`${name} done`} onClick={log}>
        <span className="tick">{done && <Icon name="check" />}</span>
      </button>
    </li>
  );
};
