import type { ReactNode } from "react";
import { useStore } from "../hooks/useStore";
import { useSyncStatus } from "../hooks/useSyncStatus";
import { Icon, type IconName } from "./Icon";
import { NavLink } from "./NavLink";
import { SyncChip } from "./SyncStatus";

type Section = { readonly href: string; readonly label: string; readonly icon: IconName };

/** On phones the sections sit in a bottom tab bar within thumb reach. */
const SECTIONS: readonly Section[] = [
  { href: "/", label: "Log", icon: "log" },
  { href: "/history", label: "History", icon: "history" },
  { href: "/exercises", label: "Exercises", icon: "exercises" },
];

/** Laid over the page rather than in it, so it comes and goes without moving what is being tapped. */
const Refusal = () => {
  const store = useStore();
  const { refusal } = useSyncStatus();

  return refusal === null ? null : (
    <div className="notices">
      <p className="notice" role="alert">
        <span>Undone: {refusal}</span>
        <button type="button" className="quiet" aria-label="Dismiss" onClick={store.dismissRefusal}>
          <Icon name="close" />
        </button>
      </p>
    </div>
  );
};

type Props = {
  /** Without it the frame is drawn alone, while the log is being opened. */
  readonly ready: boolean;
  readonly children: ReactNode;
};

/** Lifts stands on its own: its header and tab bar lead only to its own sections, never to the other apps. */
export const Layout = ({ ready, children }: Props) => (
  <>
    <header className="site-header">
      <span className="brand">Lifts</span>
      <nav>
        {SECTIONS.map(({ href, label }) => (
          <NavLink key={href} href={href} className="nav-link section-link">
            {label}
          </NavLink>
        ))}
      </nav>
      {ready && <SyncChip />}
    </header>
    <main>{children}</main>
    {ready && <Refusal />}
    <nav className="tab-bar" aria-label="Sections">
      {SECTIONS.map(({ href, label, icon }) => (
        <NavLink key={href} href={href} className="tab">
          <Icon name={icon} />
          {label}
        </NavLink>
      ))}
    </nav>
  </>
);
