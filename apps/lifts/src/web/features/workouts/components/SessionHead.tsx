import type { ReactNode } from "react";
import { SyncDot } from "../../../components/SyncStatus";
import { useNow } from "../../../hooks/useNow";
import { formatElapsed } from "../../../utils/format";
import { REST_TARGET_MS } from "../utils/session";

/** Past this a rest is over in all but name, and the clock would only distract. */
const STALE_MS = 15 * 60_000;

/** Something just deleted, which can still be put back. */
export type Undoable = { readonly label: string; readonly undo: () => void };

type FigureProps = { readonly label: string; readonly children: ReactNode; readonly className?: string | undefined };

const Figure = ({ label, children, className }: FigureProps) => (
  <div className={className}>
    <dt>{label}</dt>
    <dd className="numeric">{children}</dd>
  </div>
);

/** The rest since the last set and the time since the first, ticking on their own so the page around them does not. */
const Clocks = ({ first, last }: { readonly first: string | null; readonly last: string | null }) => {
  const now = useNow();
  const rest = last === null ? null : now - Date.parse(last);
  const resting = rest !== null && rest <= STALE_MS;
  return (
    <>
      <Figure label="Rest" className={resting && rest >= REST_TARGET_MS ? "rested" : undefined}>
        {resting ? formatElapsed(rest) : "–"}
      </Figure>
      <Figure label="Time">{first === null ? "0:00" : formatElapsed(now - Date.parse(first))}</Figure>
    </>
  );
};

type Props = {
  /** When each set was logged, in order; `null` for a workout that is over, which has no clocks to run. */
  readonly loggedTimes: readonly string[] | null;
  readonly figures: readonly { readonly label: string; readonly value: string }[];
  readonly undoable: Undoable | null;
  /** Its button. */
  readonly children: ReactNode;
};

/**
 * The bar that stays at the top of a session: its clocks and counts, and one button. What was just deleted is offered
 * back over it, so nothing below moves.
 */
export const SessionHead = ({ loggedTimes, figures, undoable, children }: Props) => (
  <div className="session-head">
    <dl className="session-figures">
      {loggedTimes !== null && <Clocks first={loggedTimes[0] ?? null} last={loggedTimes.at(-1) ?? null} />}
      {figures.map(({ label, value }) => (
        <Figure key={label} label={label} className={label.toLowerCase()}>
          {value}
        </Figure>
      ))}
    </dl>
    <SyncDot />
    {children}
    <div className="undo-region" role="status">
      {undoable !== null && (
        <div className="undo-bar">
          <span>{undoable.label} deleted</span>
          <button type="button" onClick={undoable.undo}>
            Undo
          </button>
        </div>
      )}
    </div>
  </div>
);
