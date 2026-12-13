import { field, type Ledger, log, type RequestRecord } from "./ledger.ts";
import { roles } from "./roles.ts";

export const organization = "Organization";
export const owners = [organization, ...roles.map((r) => r.name)];
export class BudgetError extends Error {}
type Expense = {
  at: string;
  owner: string;
  reference: string;
  agent: string;
  cents: number;
  request?: string;
  voided?: boolean;
};
type Accounts = { limits: Record<string, number>; expenses: Expense[] };
function accounts(s: Ledger): Accounts {
  s.finance ??= { limits: {}, expenses: [] };
  return s.finance as Accounts;
}
export function month(now: number) {
  return new Date(now).toISOString().slice(0, 7);
}
export function usd(f: FormData) {
  const amount = field(f, "amount", 12);
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(amount)) throw Error("Invalid USD");
  const [dollars, fraction = ""] = amount.split(".");
  return Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
}
export function ownerOf(q: RequestRecord) {
  return q.terms.department ?? (q.terms.action === "appoint" ? "HR" : q.terms.recipient);
}
export function report(s: Ledger, now = Date.now()) {
  const { limits, expenses } = accounts(s);
  const current = month(now);
  const entries = expenses.filter((e) => !e.voided);
  const settled = new Set(entries.map((e) => e.request));
  const actuals = entries.filter((e) => e.at.startsWith(current));
  const pending: RequestRecord[] = [],
    reservations: RequestRecord[] = [];
  for (const q of s.requests) {
    if (!q.terms.cents || settled.has(q.id)) continue;
    if (q.status === "pending" && q.terms.expires > now) pending.push(q);
    if (
      (q.status === "approved" && q.terms.expires > now) ||
      q.status === "executed" ||
      q.status === "suspended"
    )
      reservations.push(q);
  }
  const date = new Date(now);
  const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const rows = owners.map((owner) => {
    const matches = (department: string) => owner === organization || owner === department;
    const sum = (items: RequestRecord[]) =>
      items.reduce((n, q) => n + (matches(ownerOf(q)) ? q.terms.cents : 0), 0);
    const actual = actuals.reduce((n, e) => n + (matches(e.owner) ? e.cents : 0), 0);
    const reserved = sum(reservations),
      limit = limits[owner],
      used = actual + reserved;
    const forecast = Math.round((actual * days) / date.getUTCDate()) + reserved;
    if (![used, forecast].every(Number.isSafeInteger)) throw new BudgetError();
    return {
      owner,
      limit,
      actual,
      reserved,
      pending: sum(pending),
      used,
      forecast,
      available: limit === undefined ? undefined : limit - used,
    };
  });
  const total = rows[0];
  if (!total) throw Error("Missing total");
  return { current, rows, total, actuals, pending, reservations };
}
export function checkBudget(s: Ledger, q: RequestRecord, now: number) {
  const amount = q.terms.cents;
  if (!Number.isSafeInteger(amount) || amount < 0 || q.terms.currency !== "USD")
    throw new BudgetError();
  if (amount === 0) return;
  const { rows, total } = report(s, now);
  const department = rows.find((r) => r.owner === ownerOf(q) && r.owner !== organization);
  if (!department) throw new BudgetError();
  for (const row of [total, department]) {
    // An approved request is already included in the reservation total.
    const incremental = q.status === "approved" ? 0 : amount;
    if (row.available === undefined || row.available < incremental) throw new BudgetError();
  }
}
export function postEntry(s: Ledger, f: FormData, now = Date.now()) {
  const book = accounts(s);
  const op = field(f, "operation");
  if (op === "void") {
    const e = book.expenses.find((e) => e.reference === field(f, "reference"));
    if (!e || e.voided) throw Error("Missing expense");
    e.voided = true;
    log(s, `Finance · voided expense · ${e.owner} · ${e.cents} cents`);
    return;
  }
  const cents = usd(f);
  if (op === "limit") {
    const owner = field(f, "owner");
    if (!owners.includes(owner)) throw Error("Invalid owner");
    book.limits[owner] = cents;
    log(s, `Finance · monthly cap · ${owner} · ${cents} cents`);
    return;
  }
  if (op !== "expense") throw Error("Unknown entry");
  const reference = field(f, "reference", 100);
  if (book.expenses.some((e) => e.reference === reference)) throw Error("Duplicate reference");
  const id = f.get("request");
  const q = id ? s.requests.find((q) => q.id === id) : undefined;
  if (
    id &&
    (!q?.receipt ||
      !["executed", "suspended", "terminated"].includes(q.status) ||
      book.expenses.some((e) => e.request === id && !e.voided))
  )
    throw Error("Invalid settlement");
  const owner = q ? ownerOf(q) : field(f, "owner");
  if (owner === organization || !owners.includes(owner) || (!q && !cents))
    throw Error("Invalid expense");
  const agent = q ? q.terms.recipient : field(f, "agent", 120);
  book.expenses.unshift({
    at: new Date(now).toISOString(),
    owner,
    agent,
    cents,
    reference,
    ...(q ? { request: q.id } : {}),
  });
  log(s, `Finance · expense · ${owner} · ${cents} cents`);
}
