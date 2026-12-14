import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { checkBudget } from "./finance.ts";
import { digest, type Ledger, log, org } from "./ledger.ts";
import { office } from "./meet.ts";
import { enforce } from "./operations.ts";
import { guard } from "./policy.ts";

export function authorize(secret: string) {
  const expected = process.env.EVP_DIRECTOR_KEY;
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!expected || expected.trim().length < 16 || !timingSafeEqual(hash(secret), hash(expected)))
    throw Error("Director authorization required");
}
function sign(id: string, hash: string) {
  const key = process.env.EVP_DIRECTOR_KEY;
  if (!key || key.trim().length < 16) throw Error("No director key");
  return createHmac("sha256", key)
    .update(JSON.stringify([id, hash]))
    .digest("hex");
}
export function decide(s: Ledger, id: string, expected: string, op: string, secret: string) {
  authorize(secret);
  const q = s.requests.find((r) => r.id === id);
  if (!q || q.terms.organization !== org() || q.digest !== expected || digest(q.terms) !== expected)
    throw Error("Mismatched request");
  if (op === "reject" && q.status === "pending") q.status = "rejected";
  else if (op === "revoke" && q.status === "approved") q.status = "revoked";
  else if (op === "suspend" && q.status === "executed") q.status = "suspended";
  else if (op === "terminate" && (q.status === "executed" || q.status === "suspended"))
    q.status = "terminated";
  else if (op === "approve" && q.status === "pending" && q.terms.expires > Date.now()) {
    guard(s, "approve", q.terms.cents);
    enforce(s, q);
    checkBudget(s, q, Date.now());
    q.signature = sign(id, expected);
    q.status = "approved";
  } else throw Error("Invalid transition");
  log(s, `Director · ${q.status} · ${id} · ${expected}`);
  office(s).revision++;
}
// The only effect available to this executor is a local assignment or roster entry.
export function execute(s: Ledger, id: string, expected: string, now = Date.now()) {
  const q = s.requests.find((r) => r.id === id);
  if (
    q?.status !== "approved" ||
    q.receipt ||
    q.signature !== sign(id, expected) ||
    q.digest !== expected ||
    digest(q.terms) !== expected ||
    q.terms.expires <= now ||
    q.terms.organization !== org() ||
    !["appoint", "assign"].includes(q.terms.action) ||
    q.terms.currency !== "USD" ||
    !Number.isSafeInteger(q.terms.cents) ||
    q.terms.cents < 0
  )
    throw Error("No valid grant");
  guard(s, "execute", q.terms.cents);
  enforce(s, q);
  checkBudget(s, q, now);
  q.status = "executed";
  q.receipt = randomUUID();
  log(s, `Local ${q.terms.action} · ${id} · receipt ${q.receipt}`);
  office(s).revision++;
  return q.receipt;
}
