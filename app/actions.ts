"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

// "One tap to record what actually happened" — the two front-desk taps.
// Both guard on status='booked' so a stale button can't clobber a later state.

export async function checkIn(id: number) {
  await pool.query(
    `update appointments
        set status = 'checked_in', checked_in_at = now()
      where id = $1 and status = 'booked'`,
    [id]
  );
  revalidatePath("/");
}

export async function markNoShow(id: number) {
  await pool.query(
    `update appointments
        set status = 'no_show'
      where id = $1 and status = 'booked'`,
    [id]
  );
  revalidatePath("/");
}
