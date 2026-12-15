import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";

export type Query = (
  sql: string,
  ...parameters: (string | number)[]
) => Promise<Record<string, unknown>[]>;
const schema = [
  "CREATE TABLE IF NOT EXISTS plenum_authority(org TEXT PRIMARY KEY, verifier TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS plenum_beat(org TEXT PRIMARY KEY, stamp TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS plenum_space (org TEXT PRIMARY KEY, version INTEGER NOT NULL, revision INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS plenum_doc (org TEXT NOT NULL REFERENCES plenum_space(org), section TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(org,section))",
  "CREATE TABLE IF NOT EXISTS plenum_history (org TEXT NOT NULL REFERENCES plenum_space(org), revision INTEGER NOT NULL, stamp TEXT NOT NULL, actor TEXT NOT NULL, previous TEXT NOT NULL, fingerprint TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(org,revision))",
  "CREATE INDEX IF NOT EXISTS plenum_time ON plenum_history(org,stamp)",
];
export function backend() {
  return process.env.PLENUM_DATABASE_URL ? "postgres" : "sqlite";
}
async function migrate(query: Query) {
  for (const sql of schema) await query(sql);
}
async function postgres<T>(url: string, write: boolean, fn: (run: Query) => Promise<T>) {
  const { default: connect } = await import("postgres");
  const client = connect(url, { max: 1, connect_timeout: 5, onnotice: () => {} });
  try {
    const result = await client.begin(async (tx) => {
      const run: Query = async (sql, ...args) =>
        Array.from(await tx.unsafe<Record<string, unknown>[]>(sql, args));
      await run("SET LOCAL lock_timeout = '5s'");
      if (write) {
        const [ready] = await run("SELECT to_regclass('plenum_space') AS space");
        if (!ready?.space) {
          await run("SELECT pg_advisory_xact_lock(68371633)");
          await migrate(run);
        }
      } else await run("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
      return { value: await fn(run) };
    });
    return result.value as T;
  } finally {
    await client.end({ timeout: 2 });
  }
}
export async function transaction<T>(
  dir: string,
  write: boolean,
  fn: (run: Query) => Promise<T>,
): Promise<T> {
  const url = process.env.PLENUM_DATABASE_URL;
  if (url) return postgres(url, write, fn);
  if (write) await mkdir(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, "plenum.sqlite");
  for (let attempt = 0; ; attempt++) {
    let db: DatabaseSync | undefined;
    try {
      const conn = new DatabaseSync(path, { readOnly: !write });
      db = conn;
      const run: Query = async (sql, ...args) => {
        const stmt = conn.prepare(sql);
        return args.length
          ? stmt.all(Object.fromEntries(args.map((value, i) => [`$${i + 1}`, value])))
          : stmt.all();
      };
      if (write) {
        conn.exec(
          "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; BEGIN IMMEDIATE",
        );
        const version = conn.prepare("PRAGMA user_version").get()?.user_version;
        if (version === 0) {
          await migrate(run);
          // A rejected first mutation must leave a readable empty workspace.
          conn.exec("PRAGMA user_version=1; COMMIT; BEGIN IMMEDIATE");
        } else if (version !== 1) throw Error("Unsupported database version");
      } else conn.exec("BEGIN");
      const result = await fn(run);
      conn.exec("COMMIT");
      return result;
    } catch (error) {
      const code = (error as { errcode?: number }).errcode;
      if (attempt >= 80 || (code !== 5 && code !== 6)) throw error;
    } finally {
      db?.close();
    }
    await delay(Math.min(80, 5 + attempt) + Math.random() * 10);
  }
}
