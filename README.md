# Today at a site — Vesta take-home, Task 3

Rebuild of the **Scheduling → Today** screen from the Vesta master doc, as a small working app.

**Stack:** Next.js (App Router) · TypeScript · PostgreSQL (Neon) · Tailwind. Queries are raw SQL via `pg` — no ORM, so the schema and queries read exactly as written (`db/schema.sql`, `lib/queries.ts`).

## Run it

```bash
npm install
echo 'DATABASE_URL=postgresql://…' > .env.local
npm run db:setup     # applies db/schema.sql + db/seed.sql, prints a row count
npm run dev          # http://localhost:3000
```

## What I built

- The Today screen: header, tab bar, four summary cards, search + filter chips, and the run-of-day table — matched to the mock's layout, type, and palette (colors extracted from the artifact's compiled CSS, e.g. `#FAF8F1` ground, `#FF543F` accent).
- A real schema behind it, consistent with my Task 1 design: `sites`, `preparers`, `time_blocks` (with `derived_capacity` / `manual_override`, plus a **CAA lane** — `caa_capacity` / `caa_override` — because ITIN/W-7 appointments legally require a Certifying Acceptance Agent on shift), `clients`, `appointments`.
- **Every number on the screen is derived from rows, never stored**: the cards are `COUNT(*) FILTER` aggregates; "late" is computed from block start vs. a clock; "seats reopened" is cancels + no-shows. Reseeding with different data changes every number.
- **"One tap to record what actually happened"** (the screen's own subtitle): booked rows have Check in / No-show actions — server actions writing to Postgres, guarded by `where status = 'booked'` so a stale tap can't clobber a later state.
- Two sites × two days of hand-written seed data; a site/date switcher stands in for the mock's org-level navigation.

## Decisions I made where the mock didn't say (declared guesses)

- **"34 across five slots" vs. per-half-hour times:** the mock's card says five slots, but its rows show pairs at 9:00 / 9:30 / 10:00. I chose 30-minute blocks and let all counts derive from data (so my cards show the seed's real numbers, not a hard-coded 34).
- **Demo clock:** the seeded day is fixed (Feb 7), so "late" derives against a fixed in-day time, `10:12` (`lib/demo.ts`), not the wall clock. In production this would be `now()` in the site's timezone.
- **Cancelled appointments leave the run of day** (they reopen a seat and are counted in "Seats reopened"); no-shows stay visible, greyed.
- **Tabs other than Today are inert** — the brief scoped the build to Today.
- **No auth on the demo, deliberately** — the reviewers should land on the screen, not a login wall. The real product obviously needs it (the mock has sign-in screens).

## What I deliberately left out, and why

- **Booking/rescheduling flows** — Task 1 designs them; building them here would dilute the one-screen scope.
- **The waitlist offer flow** — the card counts reopened seats; offering them is coordinator workflow beyond this screen.
- **The org sidebar and other nav** — replaced by a minimal site/date switcher; the screen, not the shell, was the assignment.
- **Mobile layout** — the grid degrades acceptably but I didn't chase the mock's mobile variant; desktop is the coordinator's context for this sheet.

## Things in the mock I'd flag as wrong or confusing

1. **The Empty state still shows populated stat cards** (34/19/5/3) — if the day has nothing booked, the cards should read 0; mine do, because they derive from rows.
2. **Two 10:00 clients, same status inputs, different pills** — María shows "Late 12m" while Dmitri shows "Not arrived", yet both are booked with the same start time. There's no data on the screen that distinguishes them; a rule ("late after N minutes") would make both consistent. I derived late purely from time, so my version shows both as late.
3. **"34 appointments across five slots"** contradicts the visible half-hourly times (see guesses above).
4. **Neon free-tier cold start**: the first request after idle can take a few seconds while the database wakes — worth knowing before clicking the live link.

## One thing my AI tool got wrong, and how I caught it

The AI put the demo-clock constant in the client component and imported it into the server page. In Next.js, importing from a `"use client"` module hands the server a **client-reference proxy**, not the value — so the server compared time strings against a proxy object and counted *every* booked appointment as late: the "Late or missing" card read **10** while the filter chips (computed client-side with the real string) correctly said **2**. The mismatch between two numbers that should agree is what exposed it; verified by querying Postgres directly, then fixed by moving the constant to a plain shared module (`lib/demo.ts`). Runner-up: its first seed file called `generate_series()` over `time` values, which Postgres doesn't support — caught on the first `db:setup` run.
