#!/usr/bin/env node
// Load a dump made by scripts/backup-db.mjs into an EMPTY Postgres database.
//
//   RESTORE_DATABASE_URL="postgresql://..." node scripts/restore-db.mjs ~/dragons-backups/dragons-db-....sql.gz
//
// It refuses a database that already has tables, so it can never write over a live game by mistake.
// Everything loads in one transaction: if anything fails, the database stays empty.

import { createReadStream } from "node:fs";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
import pg from "pg";

const file = process.argv[2];
const url = process.env.RESTORE_DATABASE_URL;
if (!file || !url) {
  console.error("Usage: RESTORE_DATABASE_URL=... node scripts/restore-db.mjs <dump.sql.gz>");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const [{ n }] = (await client.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'")).rows;
  if (n > 0) throw new Error(`the target database already has ${n} tables; restore only into an empty one`);

  const input = createReadStream(file);
  const rl = createInterface({ input: file.endsWith(".gz") ? input.pipe(createGunzip()) : input, crlfDelay: Infinity });
  let statements = 0;
  let ended = false;
  for await (const line of rl) {
    if (line === "-- End of dump") ended = true;
    if (!line || line.startsWith("--")) continue;
    await client.query(line);
    if (++statements % 200 === 0) process.stdout.write(".");
  }
  if (!ended) throw new Error("the dump has no end mark: the file is cut short");
  console.log(`\nDone: ${statements} statements loaded.`);
} catch (e) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`\nRestore FAILED, nothing was kept: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
