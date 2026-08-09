import { pool } from "./db";

export type RunRow = {
    id: number;
    time: string;          // "09:00"
    start_time: string;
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
    slots: number;
    first_start: string | null;
    last_end: string | null;
};

export async function getSites() {
    const { rows } = await pool.query(
        "select id, name from sites order by id"
    );
    return rows as { id: number; name: string }[];
}

export async function getDates(siteId: number) {
    const { rows } = await pool.query(
        `select distinct b.date::text as date
            from time_blocks b
            where b.site_id = $1
            order by 1`,
        [siteId]
    );
    return rows.map((r) => r.date as string);
}

export async function getRunOfDay(siteId: number, date: string) {
    const { rows } = await pool.query(
        `select a.id,
                to_char(b.start_time, 'FMHH12:MI') as time,
                b.start_time::text as start_time,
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

export async function getDayStats(siteId: number, date: string) {
    const { rows } = await pool.query(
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
    return {
        expected: +r.expected, checked_in: +r.checked_in, no_show: +r.no_show,
        reopened: +r.reopened, docs_missing: +r.docs_missing,
        preparers: +r.preparers, caa_count: +r.caa_count, slots: +r.slots,
        first_start: r.first_start, last_end: r.last_end,
    } as DayStats;
}


