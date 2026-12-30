# Lifts

A strength training log built for powerlifting: each tailnet login keeps its own, which nobody else sees. It stands
apart from the other apps: it keeps its own look, Paper (`src/web/paper.css`), whatever theme they are in, and links
only to its own sections. A workout holds exercises in order, each with its sets: weight, reps, an optional RPE, and
whether it was a warm-up.

An exercise counts reps or, if timed (a weighted plank, a carry), seconds; which is fixed once it is logged or
programmed. An exercise may also take bodyweight into its load (a pull-up, a dip): its sets give the weight added,
written `BW+20`, and its load is that plus the workout's bodyweight, or the latest logged before it. Estimated maxes,
records and tonnage are worked out on that load; a timed exercise has none of them, and reads its longest hold
instead.

- **Log**: the session under way, as one ledger. A new one starts from a past session's exercises or empty. Every
  exercise and every set is on one page: a row a set, with what was lifted in its place last time, the weight, reps
  and RPE, the max it implies and how that compares with last session. The figures are typed where they stand on the
  system keyboard, typing replacing what a field held; a new weight carries down to the sets still to do that shared the
  old one. The box at the end of a row logs the set, or takes it back to one still to do; the number turns it into a
  warm-up and back; the cross deletes it, done or not, and offers it back for eight seconds. Nothing scrolls or moves by
  itself. The bar at the top keeps the rest since the last set, which turns blue at three minutes. An RPE is never asked
  for, and can be typed in at any time. A set that beats the best estimated max is marked as a record. What is
  planned or deleted among the sets still to do is kept on the device, so it outlasts the app being closed.
- **An exercise in full**: its name in the ledger opens it over the page: its sets in a column for each of the last
  three sessions beside today's, its trend over twelve weeks, and the weight to use for each rep count at each RPE,
  worked out from the trend, last session or today and rounded down to the exercise's weight step. Tapping a weight plans
  the next set at it. "Log all" logs every set still to do as it stands, its first RPE going to each work set without
  one, for an exercise written down after the fact.
- **History**: every workout, newest first, each open to correction in the same ledger, which then shows only what was
  done. An exercise added to a finished workout is laid out from last session as it would be under way, to log in a tap
  or two.

A finished workout is named by Claude Haiku from what was lifted in it, a couple of minutes after it is finished, so
sets sent just after the finish are counted; a daily sweep names any left unnamed. It needs `ANTHROPIC_API_KEY` set,
and without it workouts simply go unnamed. A name can be changed in the workout, or over MCP, but not cleared, and a
device that had not yet seen it never overwrites it.
- **Exercises**: each competition lift's max as its trend puts it today, with the total, then each exercise. An
  exercise's page fits its trend and reads its rep–strength profile (below), then lists the heaviest set at each rep
  count and every session.

Estimated one-rep maxes come from the Reactive Training Systems RPE chart on the whole load, taking a set without an
RPE as all-out; warm-ups never count. That arithmetic is in `src/strength.ts`, pure and shared by the server and the UI.

## Statistics

The trend is an ordinary least-squares line through each session's best estimated max over a span (twelve weeks by
default), with time in weeks so its slope reads in kilograms a week. It is drawn with the 95% confidence interval of
the line and the 95% prediction interval for a single session, both on Student's t with n − 2 degrees of freedom,
over a strip of residuals for judging whether a straight line suits the data. The latest session is held against a
line fitted to the sessions before it, so it cannot pull the line towards itself: it reads as a real rise only when
it beats that prediction interval. The total adds the three lifts' fitted values and variances, taking the lifts as
independent, on the fewest degrees of freedom among them.

The rep–strength profile first carries every work set in the span to today's level along the trend, then fits one
max to them all by least squares on load = max × the RPE chart's share for the set's reps and RPE. Each rep range
is read as its sets' mean distance from that max with a t interval, and flagged only when the interval leaves out
zero. The arithmetic is in `src/web/features/exercises/utils/fit.ts` and `progress.ts`, with tests that check the
intervals' coverage by simulation.

## It works without a connection

The app opens and logs with no network, as a gym basement requires. The device keeps a copy of the log and a queue
of changes not yet sent, shows every change at once, and sends the queue in order when the server is next reachable;
a banner counts what is waiting. Until then those changes exist only on that device, so install the app to the Home
Screen: iOS may clear the storage of a site that is only visited in Safari.

Each row's id is made on the device, a change writes the whole row, and each batch carries a key the server
remembers for thirty days, so a batch sent twice lands once. Two devices changing the same row leave whichever
change arrived last. If the server refuses a change, for instance a set for a workout since deleted elsewhere, the
device undoes it and says why.

The local copy is [TanStack DB](https://tanstack.com/db) collections persisted to SQLite in the browser. Its
packages are pinned to exact versions that were tested together; check that the app still loads and still restores
its rows offline before moving them.

## Manage the log from Claude

The lifts tools (read workouts, exercise histories, estimated maxes and rep records; log whole workouts or single
sets; correct and delete them; write programs, whose loads are fixed weights, percentages of a per-program training
max or target RPEs, rounded down to each exercise's weight step; schedule them, then move, skip or log each session) are served alone at `https://apps.<tailnet>.ts.net/lifts/mcp`, and to claude.ai
through a connector of their own at `https://apps-mcp.<tailnet>.ts.net/lifts/mcp`, not with every other app's. They act as the same Tailscale identity as the web app, and what they
change shows on a device the next time it syncs.
