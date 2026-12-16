import { randomUUID } from "node:crypto";
import { type Ledger, log } from "./ledger.ts";
import { available } from "./roles.ts";

export type Proposal = { deliverable: string; criteria: string; priority: number; days: number };
export type Action = Proposal & {
  id: string;
  owner: string;
  source: string;
  context: string;
  created: string;
  origin: "meeting" | "harness";
};
export const taskFormat =
  'Supply tasks as an array of up to three internal drafts for your department, each {"deliverable":"specific output","criteria":"how to verify","priority":1,"days":7}. Priority 1 is highest, 3 lowest. Use 1–90 days from approval. If no action is justified return [] and explain in the finding. No publishing, purchases or external actions.';

function plain(v: unknown, max: number) {
  if (typeof v !== "string" || !v.trim() || v.length > max || /\p{Cc}/u.test(v))
    throw Error("Expected a short single-line task");
  return v.trim();
}
export function proposals(data: unknown): Proposal[] {
  if (!Array.isArray(data) || data.length > 3) throw Error("Supply zero to three tasks");
  const seen = new Set<string>();
  return data.map((row) => {
    if (
      !row ||
      typeof row !== "object" ||
      !Number.isInteger(row.priority) ||
      row.priority < 1 ||
      row.priority > 3 ||
      !Number.isInteger(row.days) ||
      row.days < 1 ||
      row.days > 90
    )
      throw Error("Check task priority and days");
    const deliverable = plain(row.deliverable, 600),
      criteria = plain(row.criteria, 400);
    if (seen.has(deliverable)) throw Error("Duplicate task");
    seen.add(deliverable);
    return { deliverable, criteria, priority: row.priority, days: row.days };
  });
}
export function opinion(answer: { model: string; text: string }) {
  const value = JSON.parse(answer.text);
  if (typeof value?.text !== "string" || !value.text.trim() || value.text.length > 4000)
    throw Error("Invalid finding");
  return { ...answer, text: value.text, tasks: proposals(value.tasks) };
}
export function recordTasks(
  s: Ledger,
  source: string,
  positions: readonly { name: string; text: string; tasks?: Proposal[] }[],
  origin: Action["origin"] = "meeting",
) {
  const tasks = positions.flatMap((p) =>
    (p.tasks ?? []).map((t) => ({
      ...t,
      id: randomUUID(),
      source,
      owner: p.name,
      context: p.text.slice(0, 1000),
      origin,
      created: new Date().toISOString(),
    })),
  );
  if (tasks.length) {
    s.actions ??= [];
    s.actions.unshift(...tasks);
    log(s, `Task proposals · ${source} · ${tasks.length}`);
  }
  return tasks.map((t) => t.id);
}
export function taskList(s: Ledger, owner?: string, source?: string) {
  const requests = new Map(s.requests.filter((r) => r.terms.task).map((r) => [r.terms.task, r]));
  return (s.actions ?? [])
    .filter((t) => (!owner || owner === t.owner) && (!source || source === t.source))
    .map((t) => {
      const r = requests.get(t.id);
      const state = r?.review
        ? r.review.accepted
          ? "accepted"
          : "returned"
        : r?.status === "executed"
          ? (r.draft?.state ?? "queued")
          : (r?.status ?? (available(s, t.owner) ? "proposed" : "inactive"));
      return { ...t, state, assignment: r?.id, deadline: r?.terms.deadline, receipt: r?.receipt };
    })
    .sort((a, b) => a.priority - b.priority);
}
