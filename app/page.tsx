import Link from "next/link";
import {
  getSites,
  getDates,
  getRunOfDay,
  getDayStats,
  getWaitlist,
  type DayStats,
  type WaitlistRow,
} from "@/lib/queries";
import TodayView from "@/components/TodayView";
import ResetButton from "@/components/ResetButton";
import { DEMO_NOW } from "@/lib/demo";

type Stats = DayStats & { late_or_missing: number };

// the mock's exact card icons (inline SVG paths from the master doc)
function CardIcon({ d, stroke }: { d: string; stroke: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d={d} />
    </svg>
  );
}

const ICON_PATHS = {
  user: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  check: "M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4 12 14.01l-3-3",
  clock: "M12 8v4l3 2 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18",
  printer:
    "M4 18v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6 M6 10V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4 M4 18h16 M7 21v-3 M17 21v-3",
} as const;

const CARDS = [
  {
    key: "expected",
    title: "Expected today",
    stripe: "stripe-red",
    icon: <CardIcon d={ICON_PATHS.user} stroke="#ff543f" />,
    accent: "#FF543F",
    sub: (s: Stats) => (
      <span className="flex flex-col gap-0.5">
        <SubPairs pairs={[["Slots", s.slots]]} />
        <span>
          {s.first_start} to {s.last_end}
        </span>
      </span>
    ),
    n: (s: Stats) => s.expected,
    unit: () => "appointments",
  },
  {
    key: "checked",
    title: "Checked in",
    stripe: "stripe-green",
    icon: <CardIcon d={ICON_PATHS.check} stroke="#0d3e1b" />,
    accent: "#0D3E1B",
    sub: () => "Arrived and handed their documents to the desk",
    n: (s: Stats) => s.checked_in,
    unit: (s: Stats) => `of ${s.expected}`,
  },
  {
    key: "late",
    title: "Late or missing",
    stripe: "stripe-amber",
    icon: <CardIcon d={ICON_PATHS.clock} stroke="#c79b1f" />,
    accent: "#C79B1F",
    // label:number pairs instead of the mock's prose — the coordinator
    // scans this sheet, they don't read it (declared in the README)
    sub: (s: Stats) => (
      <SubPairs
        pairs={[
          ["Late", s.late_or_missing - s.no_show],
          ["No-show", s.no_show],
        ]}
      />
    ),
    n: (s: Stats) => s.late_or_missing,
    unit: () => "clients",
  },
  {
    key: "reopened",
    title: "Seats reopened",
    stripe: "stripe-dark",
    icon: <CardIcon d={ICON_PATHS.printer} stroke="#2b2a28" />,
    accent: "#000000",
    sub: (s: Stats) => (
      <SubPairs
        pairs={[
          ["Cancel", s.reopened - s.no_show],
          ["No-show", s.no_show],
        ]}
      />
    ),
    n: (s: Stats) => s.reopened,
    unit: () => "offered out",
  },
] as const;

function SubPairs({ pairs }: { pairs: [string, number][] }) {
  return (
    <span className="inline-flex gap-3 text-xs text-[#7A7A78]">
      {pairs.map(([label, n]) => (
        <span key={label}>
          {label}: <span className="font-semibold">{n}</span>
        </span>
      ))}
    </span>
  );
}

const TABS = [
  "Calendar",
  "Requests",
  "Screening",
  "No-shows",
  "Setup",
  "Reports",
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ site?: string; date?: string }>;
}) {
  const params = await searchParams;
  const sites = await getSites();
  const siteId = Number(params.site ?? sites[0].id);
  const site = sites.find((s) => s.id === siteId) ?? sites[0];
  const dates = await getDates(site.id);
  const date =
    params.date && dates.includes(params.date) ? params.date : dates[0];

  const [rows, rawStats, waitlist] = await Promise.all([
    getRunOfDay(site.id, date),
    getDayStats(site.id, date),
    getWaitlist(site.id, date),
  ]);

  // "late" derives from the fixed demo clock — same rule as the table pills
  const late = rows.filter(
    (r) => r.status === "booked" && r.start_time < DEMO_NOW
  ).length;
  const stats: Stats = { ...rawStats, late_or_missing: late + rawStats.no_show };

  const dateLabel = new Date(date + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413] md:text-4xl">
            Today at <span className="text-[#FF543F]">{site.name}</span>
            {" · "}
            {dateLabel}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#7A7A78] md:text-[15px]">
            The sheet the front desk works from. Who is expected, what they are
            missing, who is with them, and one tap to record what actually
            happened.
          </p>
        </div>
        <div className="flex gap-2">
          {/* the mock's phone header keeps only the primary action */}
          <button className="hidden rounded-lg border border-[rgba(60,50,30,0.2)] bg-white px-4 py-2 text-sm font-medium text-[#3D3D3C] md:block">
            Send reminders
          </button>
          <button className="rounded-lg bg-[#FF543F] px-4 py-2 text-sm font-medium text-white">
            <span className="md:hidden">Book for client</span>
            <span className="hidden md:inline">+ Book for a client</span>
          </button>
        </div>
      </div>

      {/* site / date switcher — stands in for the mock's org-level nav */}
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        {sites.map((s) => (
          <Link
            key={s.id}
            href={`/?site=${s.id}`}
            className={
              s.id === site.id
                ? "font-semibold text-[#D93B27] underline"
                : "text-[#7A7A78] hover:text-[#3D3D3C]"
            }
          >
            {s.name}
          </Link>
        ))}
        <span className="text-[rgba(60,50,30,0.2)]">|</span>
        {dates.map((d) => (
          <Link
            key={d}
            href={`/?site=${site.id}&date=${d}`}
            className={
              d === date
                ? "font-semibold text-[#D93B27] underline"
                : "text-[#7A7A78] hover:text-[#3D3D3C]"
            }
          >
            {d}
          </Link>
        ))}
      </div>

      {/* tab bar — only Today is built (the brief's scope); the rest are inert */}
      <div className="mt-6 flex gap-6 overflow-x-auto border-b border-[rgba(60,50,30,0.2)] text-sm whitespace-nowrap">
        <span className="-mb-px border-b-2 border-[#FF543F] pb-2 font-semibold text-[#141413]">
          Today{" "}
          <span className="ml-0.5 rounded bg-[#FDE8E4] px-1.5 py-0.5 text-xs font-semibold text-[#D93B27]">
            {stats.expected}
          </span>
        </span>
        {TABS.map((t) => (
          <span key={t} className="pb-2 text-[#7A7A78]">
            {t}
            {t === "No-shows" && stats.no_show > 0 && (
              <span className="ml-1 rounded bg-[#F1EFE7] px-1.5 py-0.5 text-xs text-[#7A7A78]">
                {stats.no_show}
              </span>
            )}
          </span>
        ))}
      </div>

      {/* 2 up on a phone, 4 across on desktop — same two states as the mock */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {CARDS.map((c) => (
          <div
            key={c.key}
            className="relative flex flex-col gap-3 overflow-hidden bg-white p-[22px_16px_16px] md:p-[26px_22px_20px]"
            style={{
              border: "1px solid rgba(60,50,30,0.09)",
              borderRadius: 8,
              boxShadow: "rgba(60,50,30,0.05) 0px 4px 14px",
            }}
          >
            <span
              aria-hidden
              className={`absolute inset-x-0 top-0 h-2 ${c.stripe}`}
            />
            {c.icon}
            <div>
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  letterSpacing: "-0.01em",
                  lineHeight: 1.2,
                  color: "#141413",
                }}
              >
                {c.title}
              </div>
              <div
                style={{
                  fontSize: 12.5,
                  color: "#7A7A78",
                  lineHeight: 1.45,
                  marginTop: 6,
                }}
              >
                {c.sub(stats)}
              </div>
            </div>
            <div
              className="mt-auto flex flex-wrap items-baseline gap-2"
              style={{
                paddingTop: 14,
                borderTop: "1px dashed rgba(60,50,30,0.14)",
              }}
            >
              <span
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  lineHeight: 1,
                  color: c.accent,
                }}
              >
                {c.n(stats)}
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.09em",
                  color: "#7A7A78",
                }}
              >
                {c.unit(stats)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <TodayView
        rows={rows}
        // CAA count lives in its own coverage line above the table now
        meta={`${stats.preparers} preparers · front desk covered until ${stats.last_end}`}
        caa={{ itin: stats.itin_count, caaOnShift: stats.caa_count }}
      />

      <div className="mt-10 grid grid-cols-2 gap-5 max-lg:grid-cols-1">
        {/* Seats that opened up — waitlist claims, not seat rows (Task 1 design) */}
        <section className="rounded-xl border border-[rgba(60,50,30,0.09)] bg-white p-5 shadow-sm">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold text-[#141413]">Seats that opened up</h2>
            <span className="rounded-md bg-[#FDE8E4] px-2 py-1 text-xs font-semibold text-[#D93B27]">
              {stats.reopened} open
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#7A7A78]">
            {waitlistIntro(stats)}
          </p>
          <ul className="mt-4 divide-y divide-[rgba(60,50,30,0.09)]">
            {waitlist.map((w) => (
              <li key={w.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="text-sm font-semibold text-[#141413]">
                    {w.full_name}
                  </div>
                  <div className="text-xs text-[#7A7A78]">{w.preference}</div>
                </div>
                <span
                  className={`rounded-md px-2 py-1 text-xs font-medium ${waitlistPill(w).cls}`}
                >
                  {waitlistPill(w).label}
                </span>
              </li>
            ))}
            {waitlist.length === 0 && (
              <li className="py-3 text-sm text-[#7A7A78]">
                Nobody is waiting at this site today.
              </li>
            )}
          </ul>
        </section>

        {/* Walk-in triage — the front desk's four questions */}
        <section className="rounded-xl border border-[rgba(60,50,30,0.09)] bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-[#141413]">Walk-in triage</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#7A7A78]">
            Four questions at the front desk decide whether a walk-in can be
            seen today, put on the waitlist, or referred out.
          </p>
          <ol className="mt-4 space-y-3">
            {[
              "Which tax years do you need done? More than three back years is out of scope.",
              "Was your household income under $50,000 last year?",
              "Any rental property, farm income, clergy pay, or a business loss?",
              "Do you have photo ID and Social Security or ITIN cards for everyone on the return?",
            ].map((q, i) => (
              <li key={i} className="flex gap-3 text-sm text-[#3D3D3C]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F1EFE7] text-xs font-semibold text-[#7A7A78]">
                  {i + 1}
                </span>
                {q}
              </li>
            ))}
          </ol>
          <button className="mt-5 rounded-lg border border-[rgba(60,50,30,0.2)] bg-white px-4 py-2 text-sm font-medium text-[#3D3D3C]">
            Start a walk-in
          </button>
        </section>
      </div>

      <div className="mt-10 flex items-center justify-between border-t border-[rgba(60,50,30,0.09)] pt-4 text-xs text-[#7A7A78]">
        <span>
          Demo: fixed clock at {DEMO_NOW} · data resets to the seed, nothing here
          is real client information.
        </span>
        <ResetButton />
      </div>
    </main>
  );
}

function waitlistIntro(s: Stats) {
  const cancels = s.reopened - s.no_show;
  const sentence = `${numWord(cancels)} cancel${cancels === 1 ? "" : "s"} and ${numWord(
    s.no_show
  )} no-show${s.no_show === 1 ? "" : "s"}.`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

function numWord(n: number) {
  return ["no", "one", "two", "three", "four", "five"][n] ?? String(n);
}

function waitlistPill(w: WaitlistRow) {
  if (w.status === "converted")
    return {
      label: `Accepted ${w.offered_slot}`,
      cls: "bg-[#E3EFE4] text-[#0D3E1B]",
    };
  if (w.status === "offered") {
    const left = minutesLeft(w.offer_expires_at);
    return {
      label: `Offered ${w.offered_slot}${left !== null ? ` · ${left}m left` : ""}`,
      cls: "bg-[#F6ECD4] text-[#8A6A12]",
    };
  }
  if (w.status === "expired")
    return { label: "Offer expired", cls: "bg-[#EDEBE4] text-[#7A7A78]" };
  return { label: "Next in line", cls: "bg-[#EDEBE4] text-[#7A7A78]" };
}

function minutesLeft(expires: string | null) {
  if (!expires) return null;
  const [eh, em] = expires.split(":").map(Number);
  const [nh, nm] = DEMO_NOW.split(":").map(Number);
  return Math.max(0, eh * 60 + em - (nh * 60 + nm));
}
