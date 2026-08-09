"use client";

import { useTransition } from "react";
import { resetDemoData } from "@/app/actions";

export default function ResetButton() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => startTransition(() => resetDemoData())}
      className="rounded-md border border-[rgba(60,50,30,0.2)] bg-white px-3 py-1.5 text-xs text-[#7A7A78] hover:bg-[#F1EFE7] disabled:opacity-50"
      title="Re-runs the seed so the demo starts fresh"
    >
      {pending ? "Resetting…" : "Reset demo data"}
    </button>
  );
}
