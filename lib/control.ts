import { randomUUID } from "node:crypto";
import { objective } from "./board.ts";
import { codexAsk } from "./codex.ts";
import { measure } from "./decision.ts";
import { dispatch, providerFor } from "./dispatch.ts";
import { postEntry, usd } from "./finance.ts";
import { authorize, decide } from "./gate.ts";
import { configurePlan, reviewPlan } from "./inquiry-worker.ts";
import { digest, edit, field, log, org, propose, read } from "./ledger.ts";
import { convene, office } from "./meet.ts";
import { changeTeam, note, operations, reviewWork, workFields } from "./operations.ts";
import { checkQuorum, configure, guard, policy } from "./policy.ts";
import { proposeResearch } from "./research.ts";
import { available } from "./roles.ts";
import { cancel, command } from "./runtime.ts";
import { actor } from "./store.ts";
import { launch, planSwarm } from "./swarm.ts";
export function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (typeof v !== "string" || k === "key" || v.length > 4000)
      throw Error("Use plain text fields without secrets");
    f.set(k, v);
  }
  return f;
}
export async function assignment(fields: Record<string, string>) {
  const f = form(fields);
  return edit((s) =>
    propose(s, {
      action: "assign",
      ...workFields(s, f),
      provider: providerFor(field(f, "owner")),
      cents: usd(f),
    }),
  );
}
const decisions = ["approve", "reject", "execute", "revoke", "suspend", "terminate"];
export async function request(fields: Record<string, string>) {
  const f = form(fields),
    op = field(f, "op");
  if (fields.decision !== undefined && op !== "investigation")
    throw Error("Decision specification requires investigation");
  if (
    ![
      ...decisions,
      "swarm",
      "investigation",
      "reconcile",
      "objective",
      "policy",
      "halt",
      "resume",
      "cancel",
      "settings",
      "outcome",
      "pause",
      "manage",
      "finance",
      "research",
      "hosted",
    ].includes(op)
  )
    throw Error("Unknown director action");
  if (op === "investigation") fields = await reviewPlan(fields);
  return edit((s) => {
    if (
      decisions.includes(op) &&
      !s.requests.some((q) => q.id === field(f, "id") && q.digest === field(f, "digest"))
    )
      throw Error("Check the request ID and digest");
    if (op === "swarm") {
      const batch = planSwarm(s, fields);
      fields = {
        op,
        tasks: field(f, "tasks", 1500),
        executor: field(f, "executor"),
        planHash: digest(batch),
      };
    }
    const item = {
      id: randomUUID(),
      fields,
      expires: Date.now() + 86400000,
      status: "pending" as const,
    };
    s.approvals ??= [];
    s.approvals.unshift(item);
    log(s, `Director review · ${op} · ${item.id}`);
    return { id: item.id, review: `pnpm run evp confirm ${item.id}` };
  });
}
export async function preview(id: string) {
  const s = await read(),
    a = s.approvals?.find((a) => a.id === id);
  if (a?.status !== "pending" || a.expires <= Date.now()) throw Error("No pending review");
  const q = s.requests.find((q) => q.id === a.fields.id);
  return {
    id,
    organization: org(),
    policyVersion: policy(s).version,
    fields: a.fields,
    ...(a.fields.op === "swarm" ? { swarm: planSwarm(s, a.fields) } : {}),
    terms: q?.terms,
    draft: q?.draft,
    expires: a.expires,
  };
}
export async function confirm(id: string, expected: string, key: string, decline = false) {
  return actor.run("director", () => confirmAsOwner(id, expected, key, decline));
}
async function confirmAsOwner(id: string, expected: string, key: string, decline = false) {
  authorize(key);
  const p = await preview(id);
  if (digest(p) !== expected) throw Error("Review changed");
  await edit((s) => {
    const a = s.approvals?.find((a) => a.id === id);
    if (a?.status !== "pending" || a.expires <= Date.now() || digest(a.fields) !== digest(p.fields))
      throw Error("Review unavailable");
    if (p.policyVersion !== policy(s).version) throw Error("Policy changed");
    if (!decline) {
      checkQuorum(s, id, expected);
      guard(
        s,
        field(form(p.fields), "op"),
        p.terms && ["approve", "execute"].includes(p.fields.op ?? "") ? p.terms.cents : 0,
      );
    }
    a.started = Date.now();
    a.status = decline ? "declined" : "running";
    log(s, `Director · ${a.status} · ${id}`);
  });
  if (decline) return;
  let ok = false;
  try {
    if (p.fields.op === "swarm") await launch(p.fields, p.policyVersion, key);
    else await apply(form(p.fields), key, p.policyVersion);
    ok = true;
  } finally {
    await edit((s) => {
      const a = s.approvals?.find((a) => a.id === id);
      if (a?.status === "running") {
        a.status = ok ? "done" : "failed";
        log(s, `Director · ${a.status} · ${id}`);
      }
    });
  }
}
async function apply(f: FormData, key: string, version: number) {
  const op = field(f, "op");
  if (op === "investigation" && f.get("schedule") !== "off") {
    const live = await reviewPlan({
      repos: field(f, "repos"),
      signals: String(f.get("signals") ?? ""),
    });
    if (live.approvedOrigins !== String(f.get("approvedOrigins") ?? ""))
      throw Error("GitHub origin changed");
    if (live.binding !== field(f, "binding")) throw Error("Repository scope changed");
  }
  if (op === "execute") return dispatch(field(f, "id"), field(f, "digest"), key);
  if (op === "research") {
    f.set("key", key);
    await proposeResearch(f);
    return;
  }
  if (op === "hosted") {
    const mode = field(f, "mode");
    if (!["independent", "adversarial"].includes(mode)) throw Error("Model round required");
    await convene(
      field(f, "brief", 1800),
      mode,
      false,
      codexAsk,
      field(f, "seats", 500)
        .split(",")
        .map((x) => x.trim()),
      true,
    );
    return;
  }
  await edit((s) => {
    if (policy(s).version !== version) throw Error("Policy changed");
    const c = office(s);
    if (op === "investigation") {
      for (const j of s.runtime?.jobs ?? [])
        if (j.kind === "investigation" && (j.state === "queued" || j.state === "running"))
          cancel(s, j);
      configurePlan(s, f);
      return;
    }
    if (op === "reconcile") {
      const id = field(f, "id");
      const item =
        s.runtime?.jobs.find((j) => j.id === id && j.state === "uncertain") ??
        s.approvals?.find((a) => a.id === id && a.status === "uncertain");
      if (!item || item.resolution) throw Error("Choose an unresolved interruption");
      item.resolution = field(f, "evidence", 500);
      log(s, `Reconciled · ${id}`);
      return;
    }
    if (op === "objective") {
      objective(s, f);
      c.revision++;
      return;
    }
    if (op === "policy") {
      configure(s, f);
      return;
    }
    if (["halt", "resume", "cancel"].includes(op)) {
      command(s, op, String(f.get("id") ?? ""));
      return;
    }
    if (op === "manage") {
      const action = field(f, "action");
      if (action === "department" || action === "chair") {
        if (
          c.meetings.some((m) => m.status === "collecting") ||
          s.requests.some((q) => q.draft?.state === "running")
        )
          throw Error("Wait for active round");
        if (action === "department") changeTeam(s, f);
        else {
          const name = field(f, "chair");
          if (name !== "Neutral" && !available(s, name)) throw Error("Invalid chair");
          operations(s).chair = name;
          log(s, `Chair · ${name}`);
        }
      } else if (action === "capabilities") {
        const seat = field(f, "role"),
          list = field(f, "tools", 500);
        const tools = list === "none" ? [] : list.split(",").map((v) => v.trim());
        if (!available(s, seat) || !tools.every((t) => /^[a-z][a-z0-9-]{1,63}$/.test(t)))
          throw Error("Invalid advisory tools");
        s.capabilities ??= {};
        s.capabilities[seat] = tools;
        log(s, `Advisory tools · ${seat}`);
      } else if (action === "review") reviewWork(s, f);
      else if (action === "note") note(s, f);
      else throw Error("Unknown operation");
      c.revision++;
      return;
    }
    if (op === "finance") postEntry(s, f);
    else if (op === "settings") {
      const schedule = field(f, "schedule");
      if (!["off", "daily", "weekly", "monthly", "quarterly"].includes(schedule)) throw Error();
      c.schedule = schedule;
      c.preferences = String(f.get("preferences") ?? "").slice(0, 1500);
      log(s, "Updated organization settings");
    } else if (op === "outcome" || op === "pause") {
      const meeting = c.meetings.find((m) => m.id === field(f, "id"));
      if (!meeting) throw Error();
      if (op === "pause" && meeting.status === "collecting") {
        const job = s.runtime?.jobs.find((j) => j.meeting === meeting.id && j.state === "running");
        if (job) command(s, "cancel", job.id);
        else meeting.status = "paused";
      } else if (op === "outcome" && !meeting.outcome && meeting.status === "complete") {
        if (meeting.quality) measure(meeting.quality, f);
        meeting.outcome = field(f, "result", 1600);
      } else throw Error();
      log(s, `${op} · ${meeting.id}`);
    } else {
      decide(s, field(f, "id"), field(f, "digest"), op, key);
      return;
    }
    c.revision++;
  });
}
