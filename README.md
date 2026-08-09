# Today at a site — Vesta take-home, Task 3

Rebuild of the **Scheduling → Today** screen from the Vesta master doc, as a small working app.

**Stack:** Next.js (App Router) · TypeScript · PostgreSQL (Neon) · Tailwind. 
The driver talks to Neon over HTTP rather than a TCP pool: Neon suspends the compute when idle, and a pool keeps dead sockets across that suspend, which cost me two opaque `AggregateError` crashes before I switched.

**Before you click the live link:** the database is on Neon's free tier, which suspends the compute when it goes idle. The first request after a quiet period takes a couple of seconds while it wakes; everything after that is fast.

## Run it

```bash
npm install
echo 'DATABASE_URL=postgresql://…' > .env.local
npm run db:setup     # applies db/schema.sql + db/seed.sql, prints a row count
npm run dev          # http://localhost:3000
```

## What I built

- The Today screen: header, tab bar, four summary cards, search + filter chips, and the run-of-day table — matched to the mock's layout, type, and palette (colors extracted from the artifact's compiled CSS, e.g. `#FAF8F1` ground, `#FF543F` accent).
- A real schema behind it, consistent with my Task 1 design: `sites`, `preparers`, `time_blocks` (with `derived_capacity` / `manual_override`, plus a **CAA lane** — `caa_capacity` / `caa_override` — because ITIN/W-7 appointments legally require a Certifying Acceptance Agent on shift), `clients`, `appointments`, `waitlist_entries`.
- Two sites × two days of hand-written seed data; a site/date switcher stands in for the mock's org-level navigation.
- **Every number on the screen is derived from rows, never stored**: the cards are `COUNT(*) FILTER` aggregates; "late" is computed from block start vs. a clock; "seats reopened" is cancels + no-shows. Reseeding with different data changes every number.
- **"One tap to record what actually happened"** (the screen's own subtitle): booked rows have Check in / No-show actions — server actions writing to Postgres, guarded by `where status = 'booked'` so a stale tap can't clobber a later state. Per the mock's own rule, **No-show only becomes available after the slot ends** (compared against the demo clock).
- **Walk-in triage** — the four front-desk screening questions.
- **A phone layout**, matching the mock's mobile variant: the run of day collapses to the same three columns it uses (Time · Client · Status), the header keeps only the primary action, tabs scroll horizontally and the cards stack.
- **A CAA coverage line** above the run of day — "3 ITIN clients today · 1 CAA on shift — no cover if they leave early." ITIN / W-7 work legally requires a Certifying Acceptance Agent present, so a coordinator with one CAA is one sick day away from three clients who cannot be served by anyone in the building.
- **A "Reset demo data" button** (page footer) — re-runs the same `db/schema.sql` + `db/seed.sql` as `npm run db:setup`, so the screen can be played with and reset during a demo.

## Decisions I made where the mock didn't say (declared guesses)

- **Demo clock:** the seeded day is fixed (Feb 7), so "late" derives against a fixed in-day time, `10:12` (`lib/demo.ts`), not the wall clock. In production this would be `now()` in the site's timezone.
- **Tabs other than Today are inert** — the brief scoped the build to Today.
- **Card subtitles as label:number pairs** — the mock writes prose ("Three running late, two marked no-show after the slot closed"); I changed the two right-hand cards to scannable pairs ("Late: 3 · No-show: 1", "Cancel: 1 · No-show: 1"). A coordinator glances at this sheet between clients — numbers should be findable without reading a sentence.

## What I deliberately left out, and why

- **Booking/rescheduling flows** — Task 1 designs them; building them here would dilute the one-screen scope.
- **The waitlist offer/accept flow** — the panel renders seeded claims in three states (offered / accepted / next in line), and the "8m left" countdown is derived live from `offer_expires_at` vs. the clock. But nothing *detects* a reopened seat or *sends* an offer, so I also **removed the mock's "The waitlist was offered automatically" sentence** — the screen shouldn't claim behavior the system doesn't have. My Task 1 doc defers that automation deliberately (V1 notifies the coordinator; automation earns its way in later).
- **"Start a walk-in"** — the triage questions render, but the button behind them is deliberately inert. Answering those four questions decides whether someone is seen today, waitlisted, or referred out, which means an intake flow, an eligibility rule set, and a way to place a person into a block — a second screen's worth of work, not a button.
- **The org sidebar and other nav** — replaced by a minimal site/date switcher; the screen, not the shell, was the assignment.

## Things in the mock I'd flag

1. **Numbers written as prose.** "Three running late, two marked no-show after the slot closed" isn't wrong or confusing — it reads well. It's just the wrong shape for these particular numbers. A coordinator checks this sheet in the gaps between clients and needs the count to be findable, not read. I changed the two right-hand cards to label:number pairs ("Late: 3 · No-show: 1") so the figures can be taken in at a glance.
2. **No way to see the ITIN load against CAA coverage.** The screen shows which individual appointments are ITIN / W-7, but never totals them, and never sets that against how many Certifying Acceptance Agents are actually on shift — even though only a CAA can legally certify a W-7. One CAA going home sick strands every ITIN client that day, and the coordinator would only discover it client by client. 

## One thing my AI tool got wrong, and how I caught it

Asked to seed a day of appointments, the AI assigned an ITIN / W-7 client to a preparer certified **Advanced**. That reads fine — Advanced is the senior certification — but a W-7 needs a **Certifying Acceptance Agent** specifically, and no amount of general seniority substitutes. I caught it while implementing the CAA lane in the schema: the generated data violated the same rule the design document states. 
