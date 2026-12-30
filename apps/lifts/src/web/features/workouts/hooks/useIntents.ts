import { useEffect, useState } from "react";
import { type Intents, readIntents, writeIntents } from "../utils/keptIntents";

const KEY = "lifts:to-do";

const read = (workoutId: string): Intents => {
  try {
    return readIntents(workoutId, localStorage.getItem(KEY));
  } catch {
    return new Map();
  }
};

/**
 * What the lifter has said about the sets still to do, by exercise. For the workout under way it is kept on the
 * device, so sets planned or deleted stay so when the phone drops the app between sets.
 */
export const useIntents = (workoutId: string, underWay: boolean) => {
  const [intents, setIntents] = useState<Intents>(() => (underWay ? read(workoutId) : new Map()));

  useEffect(() => {
    if (underWay) {
      try {
        localStorage.setItem(KEY, writeIntents(workoutId, intents));
      } catch {}
    }
  }, [workoutId, underWay, intents]);

  return [intents, setIntents] as const;
};
