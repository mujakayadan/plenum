import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { access, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { backend, type Query, transaction } from "./database.ts";
import type { Ledger } from "./ledger.ts";

export const actor = new AsyncLocalStorage<string>();
export function fingerprint(data: unknown) {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex");
}
const blank = (): Ledger => ({ requests: [], events: [] });
const sections = (s: Ledger) =>
  new Map(
    Object.entries(s)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => [k, JSON.stringify(v)]),
  );
const hashState = (s: Ledger) => fingerprint([...sections(s)]);
function validate(s: Ledger, name: string) {
  if (
    !s ||
    !Array.isArray(s.events) ||
    !Array.isArray(s.requests) ||
    s.requests.some((r) => r.terms.organization !== name || fingerprint(r.terms) !== r.digest) ||
    "market" in s ||
    "talent" in s
  )
    throw Error("Invalid workspace or organization");
}
async function exists(file: string) {
  try {
    await access(file);
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw e;
  }
}
async function load(run: Query, name: string, writing: boolean) {
  if (writing)
    await run(
      "INSERT INTO plenum_space(org,version,revision) VALUES($1,1,0) ON CONFLICT(org) DO NOTHING",
      name,
    );
  const [row] = await run(
    "SELECT revision,version FROM plenum_space WHERE org=$1" +
      (writing && backend() === "postgres" ? " FOR UPDATE" : ""),
    name,
  );
  if (row && row.version !== 1) throw Error("Unsupported schema");
  const revision = Number(row?.revision ?? 0);
  const docs = await run("SELECT section,body FROM plenum_doc WHERE org=$1", name);
  const state: Ledger = docs.length
    ? (Object.fromEntries(
        docs.map((r) => [String(r.section), JSON.parse(String(r.body))]),
      ) as Ledger)
    : blank();
  validate(state, name);
  const [last] = await run(
    "SELECT * FROM plenum_history WHERE org=$1 ORDER BY revision DESC LIMIT 1",
    name,
  );
  if (
    revision !== Number(last?.revision ?? 0) ||
    (!revision && docs.length) ||
    (last && (last.fingerprint !== hashState(state) || last.hash !== link(last)))
  )
    throw Error("State integrity mismatch");
  return { revision, state, head: String(last?.hash ?? "") };
}
function link(r: Record<string, unknown>) {
  return fingerprint([r.org, r.revision, r.stamp, r.actor, r.previous, r.fingerprint]);
}
export async function snapshot(dir: string, name: string) {
  if (backend() === "sqlite" && !(await exists(join(dir, "plenum.sqlite")))) {
    if (await exists(join(dir, "ledger.json"))) throw Error("Run plenum migrate first");
    return { revision: 0, state: blank(), head: "" };
  }
  return transaction(dir, false, (run) => load(run, name, false));
}
export async function update<T>(dir: string, name: string, fn: (s: Ledger) => T, seed = false) {
  if (
    !seed &&
    backend() === "sqlite" &&
    !(await exists(join(dir, "plenum.sqlite"))) &&
    (await exists(join(dir, "ledger.json")))
  )
    throw Error("Run plenum migrate first");
  return transaction(dir, true, async (run) => {
    const { state, revision, head } = await load(run, name, true);
    if (!seed && !revision && backend() === "sqlite" && (await exists(join(dir, "ledger.json"))))
      throw Error("Run plenum migrate first");
    if (seed && revision) throw Error("Restore requires an empty target");
    const before = sections(state);
    const value = fn(state);
    if (value instanceof Promise) throw Error("Mutations must be synchronous");
    validate(state, name);
    const after = sections(state);
    if (revision && before.size === after.size && [...before].every(([k, v]) => after.get(k) === v))
      return value;
    for (const k of before.keys())
      if (!after.has(k)) await run("DELETE FROM plenum_doc WHERE org=$1 AND section=$2", name, k);
    for (const [k, body] of after)
      if (!revision || before.get(k) !== body)
        await run(
          "INSERT INTO plenum_doc(org,section,body) VALUES($1,$2,$3) ON CONFLICT(org,section) DO UPDATE SET body=excluded.body",
          name,
          k,
          body,
        );
    const r = {
      org: name,
      revision: revision + 1,
      stamp: new Date().toISOString(),
      actor: actor.getStore() ?? "local",
      previous: head,
      fingerprint: hashState(state),
    };
    await run(
      "INSERT INTO plenum_history(org,revision,stamp,actor,previous,fingerprint,hash) VALUES($1,$2,$3,$4,$5,$6,$7)",
      name,
      r.revision,
      r.stamp,
      r.actor,
      head,
      r.fingerprint,
      link(r),
    );
    await run("UPDATE plenum_space SET revision=$1 WHERE org=$2", r.revision, name);
    return value;
  });
}
export async function integrity(dir: string, name: string) {
  return transaction(dir, false, async (run) => {
    const { revision, head } = await load(run, name, false);
    const history = await run("SELECT * FROM plenum_history WHERE org=$1 ORDER BY revision", name);
    let last = "";
    for (const [i, r] of history.entries()) {
      if (r.previous !== last || r.revision !== i + 1 || r.hash !== link(r))
        throw Error("Audit chain mismatch");
      last = String(r.hash);
    }
    if (last !== head || revision !== history.length) throw Error("Incomplete audit chain");
    return { organization: name, revision, head, backend: backend() };
  });
}
export async function migrate(dir: string, name: string) {
  const path = join(dir, "ledger.json");
  const input = (await exists(path)) ? await readFile(path, "utf8") : undefined;
  const state: Ledger = input === undefined ? blank() : JSON.parse(input);
  validate(state, name);
  if (input !== undefined) {
    const copy = join(dir, `ledger-${hashState(state)}.backup.json`);
    await writeFile(copy, input, {
      mode: 0o600,
      flag: "wx",
      flush: true,
    }).catch((e) => {
      if (e.code !== "EEXIST") throw e;
    });
    if ((await readFile(copy, "utf8")) !== input || (await readFile(path, "utf8")) !== input)
      throw Error("Ledger changed or backup differs");
  }
  await update(dir, name, (s) => Object.assign(s, state), true);
  const current = await snapshot(dir, name);
  if (hashState(current.state) !== hashState(state)) throw Error("Migration mismatch");
  return integrity(dir, name);
}
export async function backup(dir: string, name: string, file: string) {
  const source = await snapshot(dir, name);
  const data = { format: 1, organization: name, ...source };
  await writeFile(file, JSON.stringify({ data, checksum: fingerprint(data) }), {
    mode: 0o600,
    flag: "wx",
    flush: true,
  });
  return { revision: source.revision, file, head: source.head };
}
export async function restore(dir: string, name: string, file: string) {
  const { data, checksum } = JSON.parse(await readFile(file, "utf8"));
  if (data?.format !== 1 || data.organization !== name || checksum !== fingerprint(data))
    throw Error("Invalid backup");
  const s: Ledger = data.state;
  validate(s, name);
  for (const q of s.requests) if (q.status === "approved") q.status = "revoked";
  for (const a of s.approvals ?? [])
    if (a.status === "pending" || a.status === "running") a.status = "declined";
  s.runtime ??= { jobs: [], halted: true };
  s.runtime.halted = true;
  delete s.plan;
  for (const i of s.investigations ?? []) if (i.stage !== "complete") i.stage = "cancelled";
  for (const j of s.runtime.jobs)
    if (["queued", "running"].includes(j.state)) {
      j.state = "cancelled";
      j.finished = Date.now();
    }
  if (s.cabinet) {
    const c = s.cabinet as import("./meet.ts").Cabinet;
    c.schedule = "off";
    for (const m of c.meetings) if (m.status === "collecting") m.status = "paused";
  }
  for (const q of s.requests)
    if (q.draft?.state === "running") q.draft = { state: "discarded", text: "" };
  if (s.governance) {
    s.governance.principals = [];
    s.governance.dual = false;
    s.governance.version++;
  }
  s.events.unshift({
    at: new Date().toISOString(),
    summary: `Restore · historical checkpoint ${data.head}`,
  });
  await update(dir, name, (target) => Object.assign(target, s), true);
  return integrity(dir, name);
}
