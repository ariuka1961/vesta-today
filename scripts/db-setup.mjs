import { readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (put it in .env.local and run via npm)");

const client = new pg.Client({ connectionString: url });
await client.connect();
for (const f of ["db/schema.sql", "db/seed.sql"]) {
    console.log(`applying ${f}…`);
    await client.query(readFileSync(f, "utf8"));
}

const { rows } = await client.query(
    "select s.name, count(a.id) appts from sites s left join time_blocks b on b.site_id = s.id left join appointments a on a.time_block_id = b.id group by s.name"
);

console.table(rows);
await client.end();