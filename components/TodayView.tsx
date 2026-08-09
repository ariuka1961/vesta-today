"use client";

import { useState, useTransition } from "react";
import type { RunRow } from "@/lib/queries";
import { DEMO_NOW } from "@/lib/demo";
import { checkIn, markNoShow } from "@/app/actions";

const TYPE_LABEL = {
  simple_return: "Simple return",
  itin_w7: "ITIN / W-7",
  schedule_c: "Schedule C",
} as const;

// exact pill palette from the master doc's compiled styles
const PILL = {
  green: { background: "#E3ECE6", color: "#0D3E1B" },
  inprep: { background: "#FFE9E4", color: "#FF543F" },
  amber: { background: "#FBECD9", color: "#8A4A0E" },
  gray: { background: "#F4F3F0", color: "#7A7A78" },
  noshow: { background: "#FFE9E4", color: "#D93B27" },
} as const;

const pillStyle = (k: keyof typeof PILL) => ({
  display: "inline-flex",
  alignItems: "center",
  height: 22,
  padding: "0 9px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap" as const,
  ...PILL[k],
});

const DOC_PILL = {
  all_docs: { label: "All docs", k: "green" },
  missing: { label: "Missing", k: "amber" },
  not_confirmed: { label: "Not confirmed", k: "gray" },
} as const;

function minutesLate(row: RunRow): number {
  if (row.status !== "booked") return 0;
  const [bh, bm] = row.start_time.split(":").map(Number);
  const [nh, nm] = DEMO_NOW.split(":").map(Number);
  return Math.max(0, nh * 60 + nm - (bh * 60 + bm));
}

function statusPill(row: RunRow): { label: string; k: keyof typeof PILL } {
  const late = minutesLate(row);
  if (row.status === "done") return { label: "Done", k: "green" };
  if (row.status === "in_prep") return { label: "In prep", k: "inprep" };
  if (row.status === "checked_in") return { label: "Checked in", k: "green" };
  if (row.status === "no_show") return { label: "No-show", k: "noshow" };
  if (late > 0) return { label: `Late ${late}m`, k: "amber" };
  return { label: "Not arrived", k: "gray" };
}

const CERT_SUFFIX = { caa: " · CAA", advanced: " · Advanced", basic: "" } as const;

type Chip = "all" | "checked_in" | "late" | "no_show" | "docs_missing";

// Rendered twice: inline with the status pill on desktop, and stacked under
// the client on a phone where the status column is too narrow to tap in.
function RowActions({
  row,
  pending,
  run,
}: {
  row: RunRow;
  pending: boolean;
  run: (fn: () => void) => void;
}) {
  if (row.status !== "booked") return null;
  const tooEarly = row.end_time > DEMO_NOW;
  return (
    <span className="mt-1.5 inline-flex gap-1 opacity-70 md:mt-0">
      <button
        disabled={pending}
        onClick={() => run(() => checkIn(row.id))}
        title="Check in"
        className="whitespace-nowrap rounded-md border border-[rgba(60,50,30,0.2)] bg-white px-1.5 py-1 text-[11px] text-[#0D3E1B] hover:bg-[#E3ECE6] disabled:opacity-40"
      >
        Check in
      </button>
      <button
        disabled={pending || tooEarly}
        onClick={() => run(() => markNoShow(row.id))}
        title={tooEarly ? "No-show opens after the slot ends" : "Mark no-show"}
        className="whitespace-nowrap rounded-md border border-[rgba(60,50,30,0.2)] bg-white px-1.5 py-1 text-[11px] text-[#7A7A78] hover:bg-[#F4F3F0] disabled:opacity-40"
      >
        No-show
      </button>
    </span>
  );
}

// Grid lives in globals.css (.rod-grid) because it needs a media query:
// three columns on a phone like the mock, six from md up.

export default function TodayView({
  rows,
  meta,
  caa,
}: {
  rows: RunRow[];
  meta: string;
  caa: { itin: number; caaOnShift: number };
}) {
  const [chip, setChip] = useState<Chip>("all");
  const [q, setQ] = useState("");
  const [pending, startTransition] = useTransition();

  const counts = {
    // no-shows stay on the sheet — the coordinator still has to answer for
    // the 11:30 slot later, and a mistap needs to be visible to be undone
    all: rows.length,
    checked_in: rows.filter((r) =>
      ["checked_in", "in_prep", "done"].includes(r.status)
    ).length,
    late: rows.filter((r) => minutesLate(r) > 0).length,
    no_show: rows.filter((r) => r.status === "no_show").length,
    docs_missing: rows.filter((r) => r.doc_status === "missing").length,
  };

  const visible = rows.filter((r) => {
    if (
      chip === "checked_in" &&
      !["checked_in", "in_prep", "done"].includes(r.status)
    )
      return false;
    if (chip === "late" && minutesLate(r) === 0) return false;
    if (chip === "no_show" && r.status !== "no_show") return false;
    if (chip === "docs_missing" && r.doc_status !== "missing") return false;
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return (
      r.full_name.toLowerCase().includes(needle) ||
      (r.preparer_name ?? "").toLowerCase().includes(needle) ||
      r.time.includes(needle)
    );
  });

  const CHIPS: { key: Chip; label: string; n: number }[] = [
    { key: "all", label: "All", n: counts.all },
    { key: "checked_in", label: "Checked in", n: counts.checked_in },
    { key: "late", label: "Late", n: counts.late },
    { key: "no_show", label: "No-show", n: counts.no_show },
    { key: "docs_missing", label: "Docs missing", n: counts.docs_missing },
  ];

  return (
    <div>
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search today by client, preparer, or time"
          className="w-90 rounded-lg border border-[rgba(60,50,30,0.2)] bg-white px-3.5 py-2 text-sm
                     text-[#3D3D3C] placeholder-[#A8A7A4] outline-none focus:border-[#FF543F]"
        />
        {CHIPS.map((c) => (
          <button
            key={c.key}
            onClick={() => setChip(c.key)}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              chip === c.key
                ? "bg-[#FFE9E4] text-[#D93B27]"
                : "bg-[#F1EFE7] text-[#3D3D3C] hover:bg-[#EAE7DD]"
            }`}
          >
            {c.label}{" "}
            <span
              className={`ml-1 text-xs ${
                chip === c.key ? "text-[#D93B27]" : "text-[#7A7A78]"
              }`}
            >
              {c.n}
            </span>
          </button>
        ))}
      </div>

      {/* CAA coverage: ITIN / W-7 work legally requires a Certifying
          Acceptance Agent on shift, so the coordinator needs both numbers
          together — one CAA leaving early strands every ITIN client. */}
      {caa.itin > 0 && (
        <div
          className="mt-6 flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
          style={
            caa.caaOnShift === 0
              ? { background: "#FFE9E4", color: "#D93B27" }
              : caa.caaOnShift === 1
                ? { background: "#FBECD9", color: "#8A4A0E" }
                : { background: "#F4F3F0", color: "#7A7A78" }
          }
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 9v4 M12 17h.01 M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          </svg>
          <span>
            <strong>{caa.itin}</strong> ITIN {caa.itin === 1 ? "client" : "clients"}{" "}
            today · <strong>{caa.caaOnShift}</strong> CAA on shift
            {caa.caaOnShift === 0
              ? " — nobody here can certify a W-7"
              : caa.caaOnShift === 1
                ? " — no cover if they leave early"
                : ""}
          </span>
        </div>
      )}

      {/* the mock's header row: label · dashed leader · staffing meta */}
      <div className="mt-8 flex flex-wrap items-baseline gap-3">
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#FF543F",
          }}
        >
          Run of day
        </span>
        <span
          aria-hidden
          style={{
            flex: "1 1 0%",
            minWidth: 40,
            borderTop: "1px dashed rgba(60,50,30,0.14)",
          }}
        />
        <span style={{ fontSize: 12, color: "#7A7A78" }}>{meta}</span>
      </div>

      {/* column headings — Type / Documents / With appear from md up */}
      <div className="rod-grid" style={{ padding: "10px 8px 8px" }}>
        {["Time", "Client", "Type", "Documents", "With", "Status"].map(
          (h, i) => (
            <div
              key={h}
              className={i >= 2 && i <= 4 ? "rod-md-only" : undefined}
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "#7A7A78",
                textAlign: i === 5 ? "right" : "left",
              }}
            >
              {h}
            </div>
          )
        )}
      </div>

      {visible.map((r) => {
        const pill = statusPill(r);
        const doc = DOC_PILL[r.doc_status];
        return (
          <div
            key={r.id}
            className="rod-grid"
            style={{
              padding: "10px 8px",
              borderTop: "1px dashed rgba(60,50,30,0.14)",
            }}
          >
            <div
              className="self-start md:self-center"
              style={{
                fontSize: 12,
                fontFamily: "ui-monospace, Menlo, monospace",
                color: "#3D3D3C",
                fontWeight: 700,
              }}
            >
              {r.time}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                className="truncate"
                style={{ fontSize: 14, fontWeight: 700, color: "#141413" }}
              >
                {r.full_name}
              </div>
              <div style={{ fontSize: 11.5, color: "#7A7A78", marginTop: 2 }}>
                {r.language} · {r.is_returning ? "returning" : "new"}
              </div>
              {/* phone layout drops Type / Documents / With as columns — keep
                  the information here rather than losing it off a phone */}
              <div className="rod-sm-only" style={{ marginTop: 4 }}>
                <div style={{ fontSize: 11.5, color: "#7A7A78" }}>
                  {TYPE_LABEL[r.type]} ·{" "}
                  {r.preparer_name
                    ? `${r.preparer_name}${CERT_SUFFIX[r.certification ?? "basic"]}`
                    : "Waiting for desk"}
                </div>
                {r.doc_status !== "all_docs" && (
                  <span
                    style={{ ...pillStyle(doc.k), marginTop: 4, height: 20 }}
                  >
                    {doc.label}
                  </span>
                )}
                <RowActions row={r} pending={pending} run={startTransition} />
              </div>
            </div>
            <div className="rod-md-only" style={{ fontSize: 12.5, color: "#3D3D3C" }}>
              {TYPE_LABEL[r.type]}
            </div>
            <div className="rod-md-only">
              <span style={pillStyle(doc.k)}>{doc.label}</span>
            </div>
            <div className="rod-md-only" style={{ fontSize: 12.5, color: "#3D3D3C" }}>
              {r.preparer_name
                ? `${r.preparer_name}${CERT_SUFFIX[r.certification ?? "basic"]}`
                : "Waiting for desk"}
            </div>
            <div className="flex items-start justify-end gap-2 self-start md:items-center md:self-center">
              <span className="rod-md-only">
                <RowActions row={r} pending={pending} run={startTransition} />
              </span>
              <span style={pillStyle(pill.k)}>{pill.label}</span>
            </div>
          </div>
        );
      })}
      {visible.length === 0 && (
        <div
          className="py-10 text-center text-sm text-[#7A7A78]"
          style={{ borderTop: "1px dashed rgba(60,50,30,0.14)" }}
        >
          Nothing matches this filter.
        </div>
      )}

      <div
        className="mt-1 pt-3 text-xs text-[#7A7A78]"
        style={{ borderTop: "1px dashed rgba(60,50,30,0.14)" }}
      >
        Showing {visible.length} of {rows.length} · One tap sets attendance.
        No-show only becomes available after the slot ends.
      </div>
    </div>
  );
}
