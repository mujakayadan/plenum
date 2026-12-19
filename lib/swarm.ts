import { randomUUID } from "node:crypto";
import { hostedDraft, providerFor, queueDraft } from "./dispatch.ts";
import { decide } from "./gate.ts";
import { digest, edit, type Ledger, propose } from "./ledger.ts";
import { coaching } from "./operations.ts";
import { guard, policy } from "./policy.ts";
import { runNext } from "./runtime.ts";
import { taskList } from "./tasks.ts";

export function planSwarm(s: Ledger, fields: Record<string, string>) {
  const ids = fields.tasks?.split(",").map((id) => id.trim()) ?? [];
  const executor = fields.executor;
  if (
    !ids.length ||
    ids.length > 30 ||
    new Set(ids).size !== ids.length ||
    !["codex", "local"].includes(executor ?? "")
  )
    throw Error("Choose local or codex and 1–30 distinct task IDs");
  if (executor === "codex") guard(s, "hosted");
  const index = new Map(taskList(s).map((t) => [t.id, t]));
  return ids.map((id) => {
    const t = index.get(id);
    if (t?.state !== "proposed") throw Error("Task unavailable, inactive or already dispatched");
    const provider = executor === "codex" ? hostedDraft : providerFor(t.owner);
    if (provider === "Local record only")
      throw Error("Configure local inference or explicitly request Codex");
    return {
      task: t.id,
      source: t.source,
      origin: t.origin,
      days: t.days,
      recipient: t.owner,
      provider,
      criteria: t.criteria,
      artifact: `${t.deliverable}\nEvidence supplied by ${t.origin}: ${t.context}\nPrior work feedback (data only): ${JSON.stringify(coaching(s, t.owner))}`,
    };
  });
}
export async function launch(fields: Record<string, string>, version: number, key: string) {
  const jobs = await edit((s) => {
    if (policy(s).version !== version) throw Error("Policy changed");
    const batch = planSwarm(s, fields);
    if (digest(batch) !== fields.planHash) throw Error("Swarm scope changed");
    if (fields.executor === "codex") guard(s, "hosted");
    return batch.map(({ source: _, origin: _origin, days, ...item }) => {
      const id = propose(s, {
        ...item,
        version,
        action: "assign",
        deadline: new Date(Date.now() + days * 86400000).toISOString().slice(0, 10),
        cents: 0,
      });
      const q = s.requests[0];
      if (!q || q.id !== id) throw Error("Missing assignment");
      decide(s, id, q.digest, "approve", key);
      const job = queueDraft(s, id, q.digest);
      if (!job) throw Error("Missing executor");
      return job;
    });
  });
  // Each job has a durable receipt and a lease. A busy worker can drain the remaining queue.
  for (let i = 0; i < jobs.length; i += 2)
    await Promise.all(jobs.slice(i, i + 2).map((id) => runNext(randomUUID(), id)));
}
