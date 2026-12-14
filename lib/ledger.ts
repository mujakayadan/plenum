import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rmdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export function org() {
  return checked(process.env.EVP_ORG ?? "studio");
}
function checked(name: string) {
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) throw Error("Invalid organization");
  return name;
}
export function root(name = org()) {
  return join(
    /* turbopackIgnore: true */ process.env.EVP_HOME ?? join(homedir(), ".openevp"),
    checked(name),
  );
}
export type Terms = {
  organization: string;
  department?: string;
  agent?: string;
  dependsOn?: string;
  deadline?: string;
  criteria?: string;
  action: "appoint" | "assign";
  recipient: string;
  provider: string;
  artifact: string;
  cents: number;
  currency: "USD";
  expires: number;
};
export type RequestRecord = {
  id: string;
  terms: Terms;
  digest: string;
  status: "pending" | "approved" | "rejected" | "revoked" | "executed" | "suspended" | "terminated";
  draft?: { state: "running" | "ready" | "failed" | "discarded"; text: string };
  receipt?: string;
  review?: { accepted: boolean; note: string; at: string };
  signature?: string;
};
export type Entry = { at: string; summary: string };
export type Ledger = {
  requests: RequestRecord[];
  events: Entry[];
  cabinet?: unknown;
  conversation?: { id: string; at: string; from: string; to: string; text: string }[];
  capabilities?: Record<string, string[]>;
  approvals?: {
    id: string;
    fields: Record<string, string>;
    expires: number;
    status: "pending" | "running" | "done" | "failed" | "declined";
  }[];
  finance?: unknown;
  departments?: string[];
  operations?: unknown;
};
export function digest(data: unknown) {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex");
}
export function log(s: Ledger, summary: string) {
  s.events.unshift({ at: new Date().toISOString(), summary });
}
export function propose(s: Ledger, data: Omit<Terms, "organization" | "expires" | "currency">) {
  const terms: Terms = {
    ...data,
    organization: org(),
    currency: "USD",
    expires: Date.now() + 86400000,
  };
  const item: RequestRecord = { terms, id: randomUUID(), digest: digest(terms), status: "pending" };
  s.requests.unshift(item);
  if (s.cabinet) (s.cabinet as { revision: number }).revision++;
  log(s, `Requested ${terms.action} · ${terms.recipient} · ${item.id}`);
  return item.id;
}
export async function read(name = org()): Promise<Ledger> {
  try {
    return JSON.parse(await readFile(join(root(name), "ledger.json"), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { events: [], requests: [] };
    throw error;
  }
}
// Never hold the write lock over a model call.
export async function edit<T>(fn: (s: Ledger) => T): Promise<T> {
  const base = root(),
    lock = join(base, "writing");
  await mkdir(base, { recursive: true, mode: 0o700 });
  for (let i = 0; ; i++) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" || i >= 80) throw error;
      await delay(25);
    }
  }
  try {
    const s = await read(),
      result = fn(s);
    const temp = join(base, `${randomUUID()}.tmp`);
    await writeFile(temp, JSON.stringify(s), { mode: 0o600, flush: true });
    await rename(temp, join(base, "ledger.json"));
    return result;
  } finally {
    await rmdir(lock);
  }
}
export function field(f: FormData, key: string, max = 200) {
  const val = f.get(key);
  if (typeof val !== "string" || !val.trim() || val.length > max) throw Error(`Invalid ${key}`);
  return val.trim();
}
