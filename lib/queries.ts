import { query } from "./db";

export type RunRow = {
    id: number;
    time: string;          // "9:00"
    start_time: string;
    end_time: string;      // no-show gating: only available after the slot ends
    full_name: string;
    language: string | null;
    is_returning: boolean;
    type: "simple_return" | "itin_w7" | "schedule_c";
    doc_status: "all_docs" | "missing" | "not_confirmed";
    status: "booked" | "checked_in" | "in_prep" | "done" | "no_show";
    preparer_name: string | null;
    certification: "basic" | "advanced" | "caa" | null;
};

export type DayStats = {
    expected: number;
    checked_in: number;
    no_show: number;
    reopened: number;
    docs_missing: number;
    preparers: number;
    caa_count: number;
    itin_count: number;
    slots: number;
    first_start: string | null;
    last_end: string | null;
};

export async function getSites() {
    const { rows } = await query(
        "select id, name from sites order by id"
    );
    return rows as { id: number; name: string }[];
}

export async function getDates(siteId: number) {
    const { rows } = await query(
        `select distinct b.date::text as date
            from time_blocks b
            where b.site_id = $1
            order by 1`,
        [siteId]
    );
    return rows.map((r) => r.date as string);
}

export async function getRunOfDay(siteId: number, date: string) {
    const { rows } = await query(
        `select a.id,
                to_char(b.start_time, 'FMHH12:MI') as time,
                b.start_time::text as start_time,
                b.end_time::text as end_time,
                c.full_name, c.language, c.is_returning,
                a.type, a.doc_status, a.status,
                p.name as preparer_name, p.certification
           from appointments a
           join time_blocks b on b.id = a.time_block_id
           join clients c     on c.id = a.client_id
           left join preparers p on p.id = a.preparer_id
          where b.site_id = $1 and b.date = $2
            and a.status <> 'cancelled'   -- cancels reopen a seat; they leave the sheet
          order by b.start_time, a.id`,
        [siteId, date]
    );
    return rows as RunRow[];
}

export type WaitlistRow = {
    id: number;
    full_name: string;
    preference: string | null;
    needs_caa: boolean;
    position: number;
    status: "waiting" | "offered" | "converted" | "expired";
    offered_slot: string | null;      // "11:30"
    offer_expires_at: string | null;  // "10:20:00"
};

export async function getWaitlist(siteId: number, date: string) {
    const { rows } = await query(
        `select w.id, c.full_name, w.preference, w.needs_caa, w.position,
                w.status,
                to_char(w.offered_slot, 'FMHH12:MI') as offered_slot,
                w.offer_expires_at::text as offer_expires_at
           from waitlist_entries w
           join clients c on c.id = w.client_id
          where w.site_id = $1 and w.date = $2
          order by w.position`,
        [siteId, date]
    );
    return rows as WaitlistRow[];
}

// counts come back as strings from Postgres; times as text or null
type StatsRow = Record<keyof DayStats, string | null>;

export async function getDayStats(siteId: number, date: string) {
    const { rows } = await query<StatsRow>(
        `select
           count(*) filter (where a.status <> 'cancelled')                       as expected,
           count(*) filter (where a.status in ('checked_in','in_prep','done'))   as checked_in,
           count(*) filter (where a.status = 'no_show')                          as no_show,
           count(*) filter (where a.status in ('cancelled','no_show'))           as reopened,
           count(*) filter (where a.doc_status = 'missing'
                              and a.status <> 'cancelled')                       as docs_missing,
           count(distinct a.preparer_id) filter (where a.status <> 'cancelled')  as preparers,
           count(distinct a.preparer_id) filter (where p.certification = 'caa'
                                                   and a.status <> 'cancelled')  as caa_count,
           -- ITIN / W-7 work legally needs a Certifying Acceptance Agent on
           -- shift; surfacing both numbers turns a mid-day surprise into a plan
           count(*) filter (where a.type = 'itin_w7'
                              and a.status not in ('cancelled', 'no_show'))      as itin_count,
           count(distinct b.start_time) filter (where a.status <> 'cancelled')   as slots,
           to_char(min(b.start_time), 'FMHH12:MI')                               as first_start,
           to_char(max(b.end_time),   'FMHH12:MI')                               as last_end
         from appointments a
         join time_blocks b    on b.id = a.time_block_id
         left join preparers p on p.id = a.preparer_id
         where b.site_id = $1 and b.date = $2`,
        [siteId, date]
    );
    const r = rows[0];
    const n = (v: string | null) => Number(v ?? 0);
    return {
        expected: n(r.expected), checked_in: n(r.checked_in), no_show: n(r.no_show),
        reopened: n(r.reopened), docs_missing: n(r.docs_missing),
        preparers: n(r.preparers), caa_count: n(r.caa_count),
        itin_count: n(r.itin_count), slots: n(r.slots),
        first_start: r.first_start, last_end: r.last_end,
    } as DayStats;
}


