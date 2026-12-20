import { randomUUID } from "node:crypto";
import { codexAsk } from "./codex.ts";
import { authorize, execute } from "./gate.ts";
import type { Ledger } from "./ledger.ts";
import { edit, log } from "./ledger.ts";
import { infer, office } from "./meet.ts";
import { enforce } from "./operations.ts";
import { guard, policy } from "./policy.ts";
import { modelFor, roles } from "./roles.ts";
import { enqueue, type Job, runNext } from "./runtime.ts";
export function providerFor(name: string) {
  if (!roles.some((role) => role.name === name)) throw Error("Unknown department");
  const model = modelFor(name);
  return model
    ? `Local draft · ${process.env.EVP_ADAPTER ?? "ollama"} · ${model} · port ${process.env.EVP_INFERENCE_PORT ?? 11434}`
    : "Local record only";
}
export const hostedDraft = "Hosted Codex CLI · isolated draft";
export async function dispatch(id: string, hash: string, key: string) {
  authorize(key);
  const assignment = await edit((s) => queueDraft(s, id, hash));
  if (assignment) await runNext(randomUUID(), assignment);
}
export function queueDraft(s: Ledger, id: string, hash: string) {
  const q = s.requests.find((request) => request.id === id);
  if (!q) throw Error("No proposal");
  const receipt = execute(s, id, hash);
  if (q.terms.action !== "assign") return;
  const role = roles.find((item) => item.name === q.terms.recipient);
  if (!role) throw Error("Unknown role");
  draftProvider(s, q);
  if (q.terms.provider === "Local record only") return;
  q.draft = { state: "running", text: "" };

  return enqueue(s, {
    kind: "draft",
    key: `receipt:${receipt}`,
    receipt,
    topic: "Approved draft",
    seats: [role.name],
    mode: "independent",
    expires: q.terms.expires,
  }).id;
}
function draftProvider(s: Ledger, q: Ledger["requests"][number]) {
  if (q.terms.task && policy(s).version !== q.terms.version) throw Error("Policy changed");
  if (q.terms.task && q.terms.provider === hostedDraft) {
    guard(s, "hosted");
    return codexAsk;
  }
  if (providerFor(q.terms.recipient) !== q.terms.provider) throw Error("Provider changed");
  return infer;
}
export function prepare(s: Ledger, job: Job) {
  const receipt = job.receipt;
  const q = s.requests.find(
    (r) =>
      receipt && r.receipt === receipt && r.status === "executed" && r.draft?.state === "running",
  );
  const role = roles.find((r) => r.name === q?.terms.recipient);
  if (!q || !role || q.terms.expires <= Date.now()) throw Error("Draft no longer authorized");
  guard(s, "execute", q.terms.cents);
  enforce(s, q);
  return {
    role,
    ask: draftProvider(s, q),
    brief: [
      q.terms.artifact,
      q.terms.criteria && `Acceptance: ${q.terms.criteria}`,
      q.terms.deadline && `Due: ${q.terms.deadline}`,
    ]
      .filter(Boolean)
      .join("\n"),
    receipt,
  };
}

import { discovery, lens } from "./judgment.ts";
import { experimentReport } from "./paper.ts";
export async function complete(assignment: ReturnType<typeof prepare>) {
  const { role, brief, receipt } = assignment;
  let text = "";
  try {
    text = (
      await assignment.ask(
        role.name,
        `Prepare an internal draft as EVP ${role.name}. ${role.mandate} ${"workflow" in role ? role.workflow : ""} ${discovery} ${lens[role.name]} Apply this judgment to the requested artifact. ${experimentReport} Keep analysis out of audience-facing copy. Include uncertainties and next steps. Do not claim to have published or purchased anything.`,
        brief,
      )
    ).text;
  } catch {
    text = "";
  }
  const ready = await edit((s) => {
    const q = s.requests.find((r) => r.receipt === receipt);
    if (q?.draft?.state !== "running") throw Error("Draft cancelled");
    guard(s, "execute", q.terms.cents);
    draftProvider(s, q);
    enforce(s, q);
    if (
      q.status !== "executed" ||
      s.runtime?.halted ||
      !s.runtime?.jobs.some(
        (j) => j.receipt === receipt && j.state === "running" && (j.lease ?? 0) > Date.now(),
      )
    )
      q.draft = { state: "discarded", text: "" };
    else q.draft = { state: text ? "ready" : "failed", text };
    log(s, `Draft ${q.draft.state} · ${receipt}`);
    office(s).revision++;
    return q.draft.state === "ready";
  });
  if (!ready) throw Error("Draft failed");
}
