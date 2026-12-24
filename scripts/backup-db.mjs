#!/usr/bin/env node
// Daily database dump: the whole game database as one plain SQL file (gzip), no Postgres tools needed.
//
//   node --env-file=.env scripts/backup-db.mjs            (or BACKUP_DIR=... to choose the folder)
//
// The file is named dragons-db-YYYY-MM-DD_HH-MM.sql.gz (UTC time of the dump). Inside: the tables, their data,
// keys and indexes, in one transaction, so it can be loaded into any empty Postgres (see RESTORE.md).
// Every statement sits on its own line, so scripts/restore-db.mjs can run it line by line.
//
// With --if-needed (the hourly job of install-backup-schedule.sh) it does nothing when a dump newer than the last
// 04:00 (local time) exists. A laptop that sleeps breaks the connection, so a failed dump is tried again: ATTEMPTS
// times in a row, then every hour. No dump for over a day: a macOS notification, once a day.
// Old dumps: the last 30 days are kept, plus the newest dump of each month for a year.

import { createWriteStream, createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, renameSync, rmSync, appendFileSync, statSync } from "node:fs";
import { createGzip, createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
import { once } from "node:events";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const DIR = process.env.BACKUP_DIR || join(homedir(), "dragons-backups");
const KEEP_DAYS = 30;
const KEEP_MONTHS = 12;
const ROWS_PER_INSERT = 200;
const DUE_HOUR = 4;
const ATTEMPTS = 3;
const RETRY_PAUSE_MS = 20_000;
const ALERT_HOURS = 25;
/** The whole run may not last longer: a stuck job would block all the later ones. */
const MAX_RUN_MS = 20 * 60_000;
const DUMP_NAME = /^dragons-db-(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})\.sql\.gz$/;

mkdirSync(DIR, { recursive: true });
const log = (msg) => {
  const line = `${new Date().toISOString()} ${msg}`;
  console.log(line);
  appendFileSync(join(DIR, "backup.log"), line + "\n");
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ident = (s) => `"${s.replace(/"/g, '""')}"`;
/** A text value as a one-line SQL literal (Postgres casts it to the column's type on insert). */
const literal = (v) =>
  v === null ? "NULL" : `E'${v.replace(/\\/g, "\\\\").replace(/'/g, "''").replace(/\n/g, "\\n").replace(/\r/g, "\\r")}'`;

async function dump() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  // Every value comes back exactly as Postgres prints it, so nothing is lost in JavaScript types.
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    types: { getTypeParser: () => (v) => v },
    connectionTimeoutMillis: 30_000,
    query_timeout: 120_000,
    keepAlive: true,
  });
  // A connection lost between two queries only raises this event; without a listener it would kill the script.
  // The next query then fails, and the attempt with it.
  client.on("error", () => {});
  await client.connect();
  const q = async (sql, params) => (await client.query(sql, params)).rows;

  const stamp = new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "-");
  const name = `dragons-db-${stamp}.sql.gz`;
  const partial = join(DIR, name + ".partial");
  const gzip = createGzip({ level: 9 });
  const out = createWriteStream(partial);
  gzip.pipe(out);
  const write = async (line) => {
    if (!gzip.write(line + "\n")) await once(gzip, "drain");
  };
  const counts = {};

  try {
    // One consistent snapshot of the whole database, read-only.
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await client.query("SET TIME ZONE 'UTC'");
    const [{ server_version: version }] = await q("SHOW server_version");

    await write(`-- Dragons game database dump`);
    await write(`-- Made: ${new Date().toISOString()} (UTC), from PostgreSQL ${version}`);
    await write(`-- Load into an EMPTY database: node scripts/restore-db.mjs <this file>  (see RESTORE.md)`);
    await write(`SET client_encoding = 'UTF8';`);
    await write(`SET standard_conforming_strings = on;`);
    await write(`SET TIME ZONE 'UTC';`);
    await write(`BEGIN;`);

    // Enum types.
    const enums = await q(`
      SELECT t.typname AS name, array_to_json(array_agg(e.enumlabel ORDER BY e.enumsortorder))::text AS labels
      FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE n.nspname = 'public' GROUP BY t.typname ORDER BY t.typname`);
    for (const e of enums) {
      const labels = JSON.parse(e.labels).map((l) => `'${l.replace(/'/g, "''")}'`).join(", ");
      await write(`CREATE TYPE public.${ident(e.name)} AS ENUM (${labels});`);
    }

    // Tables (columns, types, defaults, NOT NULL). Keys and indexes come after the data, which keeps loading simple.
    const tables = (await q(`SELECT c.oid, c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY c.relname`));
    const columnsOf = {};
    for (const t of tables) {
      const cols = await q(`
        SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS notnull,
               pg_get_expr(d.adbin, d.adrelid) AS def
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
        WHERE a.attrelid = $1 AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`, [t.oid]);
      columnsOf[t.name] = cols;
      const body = cols
        .map((c) => `${ident(c.name)} ${c.type}${c.def !== null ? ` DEFAULT ${c.def}` : ""}${c.notnull === "t" ? " NOT NULL" : ""}`)
        .join(", ");
      await write(`CREATE TABLE public.${ident(t.name)} (${body});`);
    }

    // Data.
    for (const t of tables) {
      const cols = columnsOf[t.name];
      const colList = cols.map((c) => ident(c.name)).join(", ");
      const rows = await q(`SELECT ${colList} FROM public.${ident(t.name)}`);
      counts[t.name] = rows.length;
      for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
        const values = rows.slice(i, i + ROWS_PER_INSERT).map((r) => `(${cols.map((c) => literal(r[c.name])).join(", ")})`).join(", ");
        await write(`INSERT INTO public.${ident(t.name)} (${colList}) VALUES ${values};`);
      }
    }

    // Primary keys, unique and check constraints, then foreign keys, then the remaining indexes.
    const constraints = await q(`
      SELECT r.relname AS tbl, c.conname AS name, pg_get_constraintdef(c.oid) AS def
      FROM pg_constraint c JOIN pg_class r ON r.oid = c.conrelid JOIN pg_namespace n ON n.oid = c.connamespace
      WHERE n.nspname = 'public' AND c.contype IN ('p', 'u', 'c', 'f')
      ORDER BY (c.contype = 'f'), r.relname, c.conname`);
    for (const c of constraints) await write(`ALTER TABLE public.${ident(c.tbl)} ADD CONSTRAINT ${ident(c.name)} ${c.def};`);
    const indexes = await q(`
      SELECT pg_get_indexdef(i.indexrelid) AS def FROM pg_index i
      JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = i.indexrelid)
      ORDER BY c.relname`);
    for (const i of indexes) await write(`${i.def};`);

    await write(`COMMIT;`);
    await write(`-- Rows: ${JSON.stringify(counts)}`);
    await write(`-- End of dump`);
    await client.query("COMMIT");
  } finally {
    // Closing a dead connection may never answer.
    await Promise.race([client.end().catch(() => {}), sleep(5_000)]);
    gzip.end();
    await once(out, "finish");
  }

  // Read the file back: it must unpack and hold every row we wrote and the end mark.
  const seen = {};
  let ended = false;
  const rl = createInterface({ input: createReadStream(partial).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) {
    const m = /^INSERT INTO public\.("(?:[^"]|"")+") /.exec(line);
    if (m) {
      const tbl = m[1].slice(1, -1).replace(/""/g, '"');
      seen[tbl] = (seen[tbl] ?? 0) + line.split("), (").length;
    }
    if (line === "-- End of dump") ended = true;
  }
  // Row counting by "), (" can over-count when a value contains that text, so only fewer rows is an error.
  const short = Object.entries(counts).filter(([t, n]) => (seen[t] ?? 0) < n);
  if (!ended || short.length) {
    rmSync(partial, { force: true });
    throw new Error(`check failed: ${ended ? "" : "no end mark; "}${short.map(([t]) => t).join(", ")}`);
  }
  renameSync(partial, join(DIR, name));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  log(`OK ${name}: ${Object.keys(counts).length} tables, ${total} rows, ${(statSync(join(DIR, name)).size / 1e6).toFixed(1)} MB`);
}

/** Finished dumps, oldest first. */
function dumps() {
  return readdirSync(DIR).filter((f) => DUMP_NAME.test(f)).sort();
}

/** When the newest dump was made (ms), 0 if there is none. */
function newestDumpAt() {
  const m = DUMP_NAME.exec(dumps().at(-1) ?? "");
  return m ? Date.parse(`${m[1]}T${m[2]}:${m[3]}:00Z`) : 0;
}

/** The last 04:00 by this Mac's clock (ms). */
function lastDue(now = new Date()) {
  const due = new Date(now);
  due.setHours(DUE_HOUR, 0, 0, 0);
  if (due > now) due.setDate(due.getDate() - 1);
  return due.getTime();
}

/** No dump for over a day: tell the owner, at most once a day. */
function alertIfStale() {
  const newest = newestDumpAt();
  const hours = Math.floor((Date.now() - newest) / 3_600_000);
  if (hours < ALERT_HOURS) return;
  const mark = join(DIR, ".alerted");
  if (existsSync(mark) && Date.now() - Number(readFileSync(mark, "utf8")) < 86_400_000) return;
  const text = newest ? `Последняя копия сделана ${hours} ч назад. Подробности: dragons-backups/backup.log` : "Ни одной копии пока нет. Подробности: dragons-backups/backup.log";
  try {
    execFileSync("/usr/bin/osascript", ["-e", `display notification "${text}" with title "Дамп базы игры не сделан"`], { timeout: 10_000 });
    writeFileSync(mark, String(Date.now()));
    log(`notification shown: no dump for ${newest ? `${hours} h` : "ever"}`);
  } catch (e) {
    log(`notification failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Keep the last KEEP_DAYS days, plus the newest dump of each of the last KEEP_MONTHS months. */
function prune() {
  const files = dumps();
  const now = Date.now();
  const newestOfMonth = new Map();
  for (const f of files) newestOfMonth.set(f.slice(11, 18), f);
  const months = [...newestOfMonth.keys()].sort().slice(-KEEP_MONTHS);
  const keepMonthly = new Set(months.map((m) => newestOfMonth.get(m)));
  for (const f of files) {
    const age = (now - Date.parse(f.slice(11, 21) + "T00:00:00Z")) / 86_400_000;
    if (age <= KEEP_DAYS || keepMonthly.has(f)) continue;
    rmSync(join(DIR, f));
    log(`removed old ${f}`);
  }
  for (const f of readdirSync(DIR)) if (f.endsWith(".partial")) rmSync(join(DIR, f), { force: true });
}

const why = (e) => (e instanceof Error ? e.message || e.code || e.name : String(e));
function fail(text) {
  log(`FAILED: ${text}`);
  alertIfStale();
  process.exit(1);
}
process.on("uncaughtException", (e) => fail(why(e)));
process.on("unhandledRejection", (e) => fail(why(e)));

if (process.argv.includes("--if-needed") && newestDumpAt() >= lastDue()) process.exit(0);
setTimeout(() => fail(`took over ${MAX_RUN_MS / 60_000} minutes`), MAX_RUN_MS);
for (let attempt = 1; ; attempt++) {
  try {
    await dump();
    break;
  } catch (e) {
    if (attempt >= ATTEMPTS) fail(`${why(e)} (attempt ${attempt} of ${ATTEMPTS}, next try within the hour)`);
    log(`attempt ${attempt} of ${ATTEMPTS} failed: ${why(e)}; trying again`);
    await sleep(RETRY_PAUSE_MS);
  }
}
prune();
process.exit(0);
