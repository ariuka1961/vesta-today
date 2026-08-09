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

const DOC_PILL = {
  all_docs: { label: "All docs", cls: "bg-[#E3EFE4] text-[#0D3E1B]" },
  missing: { label: "Missing", cls: "bg-[#F6ECD4] text-[#8A6A12]" },
  not_confirmed: { label: "Not confirmed", cls: "bg-[#EDEBE4] text-[#7A7A78]" },
} as const;

function minutesLate(row: RunRow): number {
  if (row.status !== "booked") return 0;
  const [bh, bm] = row.start_time.split(":").map(Number);
  const [nh, nm] = DEMO_NOW.split(":").map(Number);
  return Math.max(0, nh * 60 + nm - (bh * 60 + bm));
}

function statusPill(row: RunRow) {
  const late = minutesLate(row);
  if (row.status === "done")
    return { label: "Done", cls: "bg-[#E3EFE4] text-[#0D3E1B]" };
  if (row.status === "in_prep")
    return { label: "In prep", cls: "bg-[#FBE4E0] text-[#D93B27]" };
  if (row.status === "checked_in")
    return { label: "Checked in", cls: "bg-[#E3EFE4] text-[#0D3E1B]" };
  if (row.status === "no_show")
    return { label: "No-show", cls: "bg-[#EDEBE4] text-[#7A7A78]" };
  if (late > 0)
    return { label: `Late ${late}m`, cls: "bg-[#F6ECD4] text-[#8A6A12]" };
  return { label: "Not arrived", cls: "bg-[#EDEBE4] text-[#7A7A78]" };
}

const CERT_SUFFIX = { caa: " · CAA", advanced: " · Advanced", basic: "" } as const;

type Chip = "all" | "checked_in" | "late" | "no_show" | "docs_missing";

export default function TodayView({ rows }: { rows: RunRow[] }) {
  const [chip, setChip] = useState<Chip>("all");
  const [q, setQ] = useState("");
  const [pending, startTransition] = useTransition();

  const counts = {
    all: rows.filter((r) => r.status !== "no_show").length,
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
    if (chip === "all" && r.status === "no_show") return false;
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
                ? "bg-[#FDE8E4] text-[#D93B27]"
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

      <div className="mt-8 text-xs font-semibold uppercase tracking-widest text-[#D93B27]">
        Run of day
      </div>

      <table className="mt-2 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[rgba(60,50,30,0.2)] text-left text-xs uppercase tracking-wider text-[#7A7A78]">
            <th className="py-3 pr-4 font-medium">Time</th>
            <th className="py-3 pr-4 font-medium">Client</th>
            <th className="py-3 pr-4 font-medium">Type</th>
            <th className="py-3 pr-4 font-medium">Documents</th>
            <th className="py-3 pr-4 font-medium">With</th>
            <th className="py-3 text-right font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => {
            const pill = statusPill(r);
            const doc = DOC_PILL[r.doc_status];
            return (
              <tr key={r.id} className="border-b border-[rgba(60,50,30,0.09)]">
                <td className="py-4 pr-4 font-mono text-xs text-[#3D3D3C]">
                  {r.time}
                </td>
                <td className="py-4 pr-4">
                  <div className="font-semibold text-[#141413]">
                    {r.full_name}
                  </div>
                  <div className="text-xs text-[#7A7A78]">
                    {r.language} · {r.is_returning ? "returning" : "new"}
                  </div>
                </td>
                <td className="py-4 pr-4 text-[#3D3D3C]">
                  {TYPE_LABEL[r.type]}
                </td>
                <td className="py-4 pr-4">
                  <span
                    className={`rounded-md px-2 py-1 text-xs font-medium ${doc.cls}`}
                  >
                    {doc.label}
                  </span>
                </td>
                <td className="py-4 pr-4 text-[#3D3D3C]">
                  {r.preparer_name
                    ? `${r.preparer_name}${CERT_SUFFIX[r.certification ?? "basic"]}`
                    : "Waiting for desk"}
                </td>
                <td className="py-4 text-right">
                  <span className="inline-flex items-center gap-2">
                    {r.status === "booked" && (
                      <span className="inline-flex gap-1 opacity-70">
                        <button
                          disabled={pending}
                          onClick={() =>
                            startTransition(() => checkIn(r.id))
                          }
                          title="Check in"
                          className="rounded-md border border-[rgba(60,50,30,0.2)] bg-white px-2 py-1 text-xs text-[#0D3E1B] hover:bg-[#E3EFE4] disabled:opacity-40"
                        >
                          Check in
                        </button>
                        <button
                          disabled={pending}
                          onClick={() =>
                            startTransition(() => markNoShow(r.id))
                          }
                          title="Mark no-show"
                          className="rounded-md border border-[rgba(60,50,30,0.2)] bg-white px-2 py-1 text-xs text-[#7A7A78] hover:bg-[#EDEBE4] disabled:opacity-40"
                        >
                          No-show
                        </button>
                      </span>
                    )}
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-medium ${pill.cls}`}
                    >
                      {pill.label}
                    </span>
                  </span>
                </td>
              </tr>
            );
          })}
          {visible.length === 0 && (
            <tr>
              <td
                colSpan={6}
                className="py-10 text-center text-sm text-[#7A7A78]"
              >
                Nothing matches this filter.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
