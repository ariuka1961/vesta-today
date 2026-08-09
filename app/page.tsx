import Link from "next/link";
import {
  getSites,
  getDates,
  getRunOfDay,
  getDayStats,
  type DayStats,
} from "@/lib/queries";
import TodayView from "@/components/TodayView";
import { DEMO_NOW } from "@/lib/demo";

type Stats = DayStats & { late_or_missing: number };

const CARDS = [
  {
    key: "expected",
    title: "Expected today",
    stripe: "stripe-red",
    accent: "text-[#D93B27]",
    sub: (s: Stats) => `Across ${s.slots} slots, ${s.first_start} to ${s.last_end}`,
    n: (s: Stats) => s.expected,
    unit: () => "appointments",
  },
  {
    key: "checked",
    title: "Checked in",
    stripe: "stripe-green",
    accent: "text-[#0D3E1B]",
    sub: () => "Arrived and handed their documents to the desk",
    n: (s: Stats) => s.checked_in,
    unit: (s: Stats) => `of ${s.expected}`,
  },
  {
    key: "late",
    title: "Late or missing",
    stripe: "stripe-amber",
    accent: "text-[#C79B1F]",
    sub: (s: Stats) =>
      `${s.late_or_missing - s.no_show} running late, ${s.no_show} marked no-show after the slot closed`,
    n: (s: Stats) => s.late_or_missing,
    unit: () => "clients",
  },
  {
    key: "reopened",
    title: "Seats reopened",
    stripe: "stripe-dark",
    accent: "text-[#141413]",
    sub: (s: Stats) => {
      const cancels = s.reopened - s.no_show;
      return `${cancels} cancel${cancels === 1 ? "" : "s"} and ${s.no_show} no-show${
        s.no_show === 1 ? "" : "s"
      }, offered back out`;
    },
    n: (s: Stats) => s.reopened,
    unit: () => "offered out",
  },
] as const;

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

  const [rows, rawStats] = await Promise.all([
    getRunOfDay(site.id, date),
    getDayStats(site.id, date),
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
    <main className="mx-auto w-full max-w-6xl px-8 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-[#141413]">
            Today at <span className="text-[#FF543F]">{site.name}</span>
            {" · "}
            {dateLabel}
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#7A7A78]">
            The sheet the front desk works from. Who is expected, what they are
            missing, who is with them, and one tap to record what actually
            happened.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="rounded-lg border border-[rgba(60,50,30,0.2)] bg-white px-4 py-2 text-sm font-medium text-[#3D3D3C]">
            Send reminders
          </button>
          <button className="rounded-lg bg-[#FF543F] px-4 py-2 text-sm font-medium text-white">
            + Book for a client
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
      <div className="mt-6 flex gap-6 border-b border-[rgba(60,50,30,0.2)] text-sm">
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

      <div className="mt-6 grid grid-cols-4 gap-5 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {CARDS.map((c) => (
          <div
            key={c.key}
            className="overflow-hidden rounded-xl border border-[rgba(60,50,30,0.09)] bg-white shadow-sm"
          >
            <div className={`h-2 ${c.stripe}`} />
            <div className="p-5">
              <div className="font-semibold text-[#141413]">{c.title}</div>
              <div className="mt-1 min-h-10 text-xs leading-relaxed text-[#7A7A78]">
                {c.sub(stats)}
              </div>
              <div className="mt-3 border-t border-dashed border-[rgba(60,50,30,0.14)] pt-3">
                <span className={`text-3xl font-bold ${c.accent}`}>
                  {c.n(stats)}
                </span>{" "}
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[#7A7A78]">
                  {c.unit(stats)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 text-right text-xs text-[#7A7A78]">
        {stats.preparers} preparers · {stats.caa_count} CAA · front desk covered
        until {stats.last_end}
      </div>

      <TodayView rows={rows} />
    </main>
  );
}
