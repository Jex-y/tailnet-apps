import { useEffect, useState } from "react";
import { Workout } from "../../../../contract";
import type { WorkoutDetail } from "../../../../log";
import { ConfirmButton } from "../../../components/ConfirmButton";
import type { WorkoutActions } from "../api/workouts";

const Bodyweight = Workout.shape.bodyweightKg.unwrap();

const written = (kg: number | null): string => (kg === null ? "" : String(kg));

type Props = {
  readonly workout: WorkoutDetail;
  readonly actions: WorkoutActions;
  readonly onRemove: () => void;
};

/** What is said of the session as a whole, below its sets. */
export const SessionDetails = ({ workout, actions, onRemove }: Props) => {
  const [name, setName] = useState(workout.name ?? "");
  // The name Claude gives arrives with a sync, likely while the finished workout is open.
  useEffect(() => setName(workout.name ?? ""), [workout.name]);
  const [notes, setNotes] = useState(workout.notes);
  const [bodyweight, setBodyweight] = useState(written(workout.bodyweightKg));

  const saveName = () => {
    const typed = name.trim();
    // A name can be changed but not cleared: blank leaves it as it was.
    if (typed === "") {
      setName(workout.name ?? "");
    } else if (typed !== workout.name) {
      actions.update(workout, { name: typed });
    }
  };
  const saveBodyweight = () => {
    const typed = bodyweight.trim().replace(",", ".");
    const parsed = typed === "" ? null : Bodyweight.safeParse(Number(typed));
    if (parsed !== null && !parsed.success) {
      setBodyweight(written(workout.bodyweightKg));
    } else if ((parsed?.data ?? null) !== workout.bodyweightKg) {
      actions.update(workout, { bodyweightKg: parsed?.data ?? null });
    }
  };

  return (
    <section aria-label="The session">
      <div className="fields">
        <label>
          <span>Date</span>
          <input
            type="date"
            className="numeric"
            value={workout.date}
            onChange={(event) => event.target.value !== "" && actions.update(workout, { date: event.target.value })}
          />
        </label>
        <label>
          <span>Bodyweight, kg</span>
          <input
            className="numeric"
            inputMode="decimal"
            enterKeyHint="done"
            value={bodyweight}
            placeholder="–"
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setBodyweight(event.target.value)}
            onBlur={saveBodyweight}
          />
        </label>
        <label>
          <span>Name</span>
          <input
            value={name}
            placeholder={workout.finishedAt === null ? "Given once finished" : "–"}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            onBlur={saveName}
          />
        </label>
        <label>
          <span>Notes</span>
          <textarea
            rows={2}
            value={notes}
            placeholder="–"
            maxLength={10_000}
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => notes !== workout.notes && actions.update(workout, { notes })}
          />
        </label>
      </div>
      <ConfirmButton className="text-button danger" confirm="Tap again to delete it all" onConfirm={onRemove}>
        Delete workout
      </ConfirmButton>
    </section>
  );
};
