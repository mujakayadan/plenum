import { randomUUID } from "node:crypto";
import { field, type Ledger, log } from "./ledger.ts";
import { available } from "./roles.ts";

export function deadline(date: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("Use a calendar date YYYY-MM-DD");
  return date;
}
function metric(f: FormData, key: string) {
  const v = Number(field(f, key, 32));
  if (!Number.isFinite(v) || Math.abs(v) > 1e12) throw Error("Invalid metric");
  return v;
}
export function objective(s: Ledger, f: FormData) {
  s.objectives ??= [];
  const goals = s.objectives;
  const action = field(f, "action");
  if (action === "create") {
    const owner = field(f, "owner"),
      target = metric(f, "target"),
      baseline = metric(f, "baseline");
    if (!available(s, owner) || baseline === target)
      throw Error("Choose an active owner and distinct target");
    const id = randomUUID();
    goals.unshift({
      id,
      label: field(f, "label"),
      owner,
      due: deadline(field(f, "due")),
      unit: field(f, "unit", 32),
      target,
      baseline,
      updates: [],
    });
    log(s, `Objective opened · ${id}`);
    return;
  }
  const goal = goals.find((o) => o.id === field(f, "id"));
  if (!goal) throw Error("Unknown objective");
  if (action === "update")
    goal.updates.unshift({
      at: new Date().toISOString(),
      value: metric(f, "value"),
      evidence: field(f, "evidence", 500),
    });
  else if (action === "transfer" && available(s, field(f, "owner"))) goal.owner = field(f, "owner");
  else throw Error("Invalid objective operation");
  log(s, `Objective ${action} · ${goal.id}`);
}
export function scorecard(s: Ledger, today = new Date().toISOString().slice(0, 10)) {
  return (s.objectives ?? []).map((g) => {
    const current = g.updates[0]?.value ?? g.baseline;
    const progress = (current - g.baseline) / (g.target - g.baseline);
    return {
      id: g.id,
      label: g.label,
      owner: g.owner,
      due: g.due,
      current,
      target: g.target,
      unit: g.unit,
      percent: Math.round(progress * 100),
      status:
        progress >= 1
          ? "achieved"
          : !available(s, g.owner)
            ? "needs owner"
            : today > g.due
              ? "overdue"
              : "open",
      evidence: g.updates[0]?.evidence,
    };
  });
}
export function message(
  s: Ledger,
  from: string,
  to: string,
  text: string,
  parent?: string,
  due?: string,
) {
  if (!available(s, from) || from === to || (to !== "Board" && !available(s, to)))
    throw Error("Unknown or same seat");
  s.conversation ??= [];
  const messages = s.conversation;
  if (parent) {
    const map = new Map(messages.map((m) => [m.id, m]));
    const prior = map.get(parent);
    if (!prior || prior.to !== from || (to !== prior.from && to !== "Board"))
      throw Error("Reply to sender or escalate to Board");
    let cursor: typeof prior | undefined = prior;
    for (let i = 0; cursor; i++) {
      if (i >= 8) throw Error("Thread full");
      cursor = cursor.parent ? map.get(cursor.parent) : undefined;
    }
    prior.ack ??= new Date().toISOString();
  }
  const item = {
    id: randomUUID(),
    at: new Date().toISOString(),
    from,
    to,
    text,
    ...(parent ? { parent } : {}),
    ...(due ? { due: deadline(due) } : {}),
  };
  messages.unshift(item);
  log(s, `Harness report · ${from} → ${to}`);
  return { id: item.id };
}
export function escalations(s: Ledger, today = new Date().toISOString().slice(0, 10)) {
  return (
    s.conversation
      ?.filter((m) => m.due && m.due < today && !m.ack)
      .slice(0, 20)
      .map(({ id, from, to, due }) => ({ id, from, to, due })) ?? []
  );
}
