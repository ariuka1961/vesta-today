"use server";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { query, runSqlScript } from "@/lib/db";

// "One tap to record what actually happened" — the two front-desk taps.
// Both guard on status='booked' so a stale button can't clobber a later state.

export async function checkIn(id: number) {
  try {
    await query(
      `update appointments
          set status = 'checked_in', checked_in_at = now()
        where id = $1 and status = 'booked'`,
      [id]
    );
  } catch (err) {
    // don't crash the screen over a lost write — the tap can be repeated
    console.error("checkIn failed:", err);
  }
  revalidatePath("/");
}

export async function markNoShow(id: number) {
  try {
    await query(
      `update appointments
          set status = 'no_show'
        where id = $1 and status = 'booked'`,
      [id]
    );
  } catch (err) {
    console.error("markNoShow failed:", err);
  }
  revalidatePath("/");
}

// Demo tooling: put the seed data back so the screen can be played with and
// reset. Runs the same db/*.sql files as `npm run db:setup` — one source of
// truth for the schema. Harmless by design: this app holds only seed data.
export async function resetDemoData() {
  try {
    for (const file of ["schema.sql", "seed.sql"]) {
      const script = await readFile(
        path.join(process.cwd(), "db", file),
        "utf8"
      );
      await runSqlScript(script);
    }
  } catch (err) {
    console.error("resetDemoData failed:", err);
  }
  revalidatePath("/");
}
