import { neon } from "@neondatabase/serverless";

// Neon over HTTP rather than a TCP connection pool.
//
// Why: Neon's free tier suspends the compute after idle. A pg.Pool keeps
// sockets open across that suspend, so the next request hands the app a dead
// connection — surfacing as an unhelpful AggregateError, and (worse) an idle
// client can throw asynchronously and take the process down. HTTP is
// stateless: every query stands alone, there is no pool to go stale and
// nothing to exhaust when several serverless instances run at once.
const sql = neon(process.env.DATABASE_URL!, { fullResults: true });

export type Row = Record<string, unknown>;

export async function query<R extends Row>(
  text: string,
  params: unknown[] = []
): Promise<{ rows: R[] }> {
  // one retry covers the ~1s wake-up on the first request after idle
  try {
    return (await sql.query(text, params)) as { rows: R[] };
  } catch {
    await new Promise((r) => setTimeout(r, 1200));
    return (await sql.query(text, params)) as { rows: R[] };
  }
}

// Split a .sql file into single statements: the HTTP endpoint runs one
// statement per request. Quote- and comment-aware, which is all our files
// need (no dollar-quoting, no procedural blocks).
export function splitStatements(script: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inString = false;
  let inComment = false;

  for (let i = 0; i < script.length; i++) {
    const c = script[i];
    if (inComment) {
      if (c === "\n") inComment = false;
      continue;
    }
    if (!inString && c === "-" && script[i + 1] === "-") {
      inComment = true;
      i++;
      continue;
    }
    if (c === "'") inString = !inString;
    if (c === ";" && !inString) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// One HTTP round trip, wrapped in a transaction: the script either applies
// whole or not at all. Sending the statements one at a time also worked, but
// a network blip partway through would leave the database half-reset.
export async function runSqlScript(script: string) {
  const statements = splitStatements(script);
  await sql.transaction(statements.map((s) => sql.query(s)));
}
