import { useEffect } from "react";
import { flushSync } from "react-dom";

/**
 * Takes what is being typed before any tap on a button or link acts. On iOS such a tap leaves the field focused, so
 * without this a set would be logged, or the page left, with the figure in the field still untaken.
 */
export const useSettledTaps = () => {
  useEffect(() => {
    const settle = (event: MouseEvent) => {
      const focused = document.activeElement;
      if (
        event.target instanceof Element &&
        event.target.closest("button, a") !== null &&
        (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement)
      ) {
        flushSync(() => focused.blur());
      }
    };
    document.addEventListener("click", settle, true);
    return () => document.removeEventListener("click", settle, true);
  }, []);
};
