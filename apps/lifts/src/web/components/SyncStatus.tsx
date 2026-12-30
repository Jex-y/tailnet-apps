import { useSyncStatus } from "../hooks/useSyncStatus";

/** Why changes made here cannot wait for a connection, where they cannot. */
const LIMITS = {
  device: null,
  none: "This browser cannot keep the log on the device, so changes need a connection.",
  "other-tab": "The log is open in another tab, so changes made in this one need a connection.",
} as const;

/**
 * Sits in the header, where nothing moves when it changes: quiet while everything is on the server, a count while
 * changes wait to be sent, and a standing word where the device cannot hold them at all.
 */
export const SyncChip = () => {
  const { pending, durability } = useSyncStatus();
  const limit = LIMITS[durability];

  if (limit !== null) {
    return (
      <span className="sync limited" role="status" title={limit}>
        <span className="sync-dot" aria-hidden="true" />
        Online only
        <span className="visually-hidden">{limit}</span>
      </span>
    );
  }
  return (
    <span className={pending > 0 ? "sync waiting" : "sync"} role="status">
      <span className="sync-dot" aria-hidden="true" />
      {pending > 0 ? `${pending} to sync` : <span className="visually-hidden">Everything is synced</span>}
    </span>
  );
};

/** The same in the space of a dot and a count, for a session's own bar, which stands in for the header on a phone. */
export const SyncDot = () => {
  const { pending, durability } = useSyncStatus();
  const limit = LIMITS[durability];
  const state = limit !== null ? "limited" : pending > 0 ? "waiting" : "";

  return (
    <span className={`sync compact ${state}`.trim()} title={limit ?? undefined}>
      <span className="sync-dot" aria-hidden="true" />
      <span className="visually-hidden">{limit ?? (pending > 0 ? `${pending} to sync` : "Everything is synced")}</span>
      {limit !== null ? (
        <span aria-hidden="true">
          Online
          <br />
          only
        </span>
      ) : (
        pending > 0 && <span aria-hidden="true">{pending}</span>
      )}
    </span>
  );
};
