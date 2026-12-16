import { createHash, randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { actor, snapshot, update } from "./store.ts";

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
  task?: string;
  version?: number;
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
  actions?: import("./tasks.ts").Action[];
  plan?: import("./inquiry-worker.ts").Plan;
  investigations?: import("./investigation.ts").Investigation[];
  runtime?: import("./runtime.ts").Runtime;
  governance?: import("./policy.ts").Governance;
  requests: RequestRecord[];
  events: Entry[];
  cabinet?: unknown;
  objectives?: {
    id: string;
    label: string;
    owner: string;
    due: string;
    unit: string;
    target: number;
    baseline: number;
    updates: { at: string; value: number; evidence: string }[];
  }[];
  conversation?: {
    parent?: string;
    due?: string;
    ack?: string;
    id: string;
    at: string;
    from: string;
    to: string;
    text: string;
  }[];
  capabilities?: Record<string, string[]>;
  approvals?: {
    id: string;
    fields: Record<string, string>;
    expires: number;
    started?: number;
    resolution?: string;
    endorsements?: { identity: string; signature: string; hash: string }[];
    status: "pending" | "running" | "done" | "failed" | "declined" | "uncertain";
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
  return (await snapshot(root(name), name)).state;
}
export async function edit<T>(fn: (s: Ledger) => T): Promise<T> {
  return update(root(), org(), (s) => {
    const label = actor.getStore();
    if (
      label?.startsWith("operator:") &&
      !s.governance?.principals.some(
        (p) =>
          p.id === label.slice(9) && p.role === "operator" && !p.revoked && p.expires > Date.now(),
      )
    )
      throw Error("Operator unavailable");
    return fn(s);
  });
}
export function field(f: FormData, key: string, max = 200) {
  const val = f.get(key);
  if (typeof val !== "string" || !val.trim() || val.length > max) throw Error(`Invalid ${key}`);
  return val.trim();
}
