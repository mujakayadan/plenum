import { randomUUID } from "node:crypto";
import { transaction } from "./database.ts";
import { complete, prepare } from "./dispatch.ts";
import { agenda } from "./initiative.ts";
import { duePlan, investigateJob, type Plan } from "./inquiry-worker.ts";
import { edit, type Ledger, log, org, read, root } from "./ledger.ts";
import { convene, due, type Meeting, office } from "./meet.ts";
import { guard } from "./policy.ts";
import { available, roster } from "./roles.ts";
import { actor } from "./store.ts";

export type Job = {
  id: string;
  key: string;
  priority: number;
  created: number;
  runAt: number;
  requestedAt?: number;
  attempt: number;
  maxAttempts: number;
  plan?: Plan;
  decision?: import("./decision.ts").DecisionSpec;
  kind: "investigation" | "meeting" | "scheduled" | "draft";
  topic: string;
  seats: string[];
  mode: string;
  state: "queued" | "running" | "completed" | "failed" | "cancelled" | "uncertain";
  owner?: string;
  lease?: number;
  expires: number;
  finished?: number;
  error?: string;
  resolution?: string;
  meeting?: string;
  receipt?: string;
};
export type Runtime = { jobs: Job[]; halted: boolean };
export function runtime(s: Ledger): Runtime {
  s.runtime ??= { jobs: [], halted: false };
  return s.runtime;
}
export function enqueue(
  s: Ledger,
  spec: Pick<Job, "key" | "topic" | "mode" | "seats" | "kind"> &
    Partial<
      Pick<Job, "decision" | "plan" | "priority" | "receipt" | "maxAttempts" | "runAt" | "expires">
    >,
  now = Date.now(),
) {
  const rt = runtime(s);
  const existing = rt.jobs.find((j) => j.key === spec.key);
  if (existing) {
    if (
      existing.kind !== spec.kind ||
      existing.priority !== (spec.priority ?? 5) ||
      existing.maxAttempts !== (spec.maxAttempts ?? 1) ||
      spec.runAt !== existing.requestedAt ||
      existing.topic !== spec.topic ||
      existing.mode !== spec.mode ||
      JSON.stringify(existing.decision) !== JSON.stringify(spec.decision) ||
      existing.seats.join() !== spec.seats.join()
    )
      throw Error("A different job owns this key");
    return existing;
  }
  if (rt.halted || rt.jobs.filter((j) => ["queued", "running"].includes(j.state)).length >= 100)
    throw Error("Runtime halted or at capacity");
  if (
    !spec.key ||
    spec.key.length > 120 ||
    !spec.topic.trim() ||
    spec.topic.length > (spec.kind === "meeting" ? 4096 : 1800) ||
    !["simulation", "adversarial", "debate", "independent"].includes(spec.mode)
  )
    throw Error("Invalid job");
  if (
    !spec.seats.every((n) => available(s, n)) ||
    new Set(spec.seats).size !== spec.seats.length ||
    spec.seats.length < (spec.kind === "draft" ? 1 : 2)
  )
    throw Error("Invalid roster");
  const job: Job = {
    ...spec,
    id: randomUUID(),
    state: "queued",
    created: now,
    runAt: spec.runAt ?? now,
    ...(spec.runAt !== undefined ? { requestedAt: spec.runAt } : {}),
    expires: spec.expires ?? now + 86400000,
    priority: spec.priority ?? 5,
    attempt: 0,
    maxAttempts: spec.maxAttempts ?? 1,
  };
  if (
    !Number.isInteger(job.priority) ||
    job.priority < 0 ||
    job.priority > 9 ||
    !Number.isInteger(job.maxAttempts) ||
    job.maxAttempts < 1 ||
    job.maxAttempts > 3 ||
    !Number.isSafeInteger(job.runAt) ||
    job.runAt < 0 ||
    job.runAt >= job.expires
  )
    throw Error("Invalid execution limits");
  rt.jobs.push(job);
  log(s, `Queued · ${job.kind} · ${job.id}`);
  return job;
}
export function cancel(s: Ledger, j: Job, now = Date.now()) {
  if (j.state !== "running" && j.state !== "queued") throw Error("Job already closed");
  j.state = "cancelled";
  for (const i of s.investigations ?? [])
    if (i.job === j.id && i.stage !== "complete") i.stage = "cancelled";
  j.finished = now;
  const m = office(s).meetings.find((m) => m.id === j.meeting);
  if (m?.status === "collecting") m.status = "paused";
  const q = s.requests.find((q) => q.receipt && q.receipt === j.receipt);
  if (q?.draft?.state === "running") q.draft = { state: "discarded", text: "" };
  log(s, `Cancelled · ${j.id}`);
}
export function command(s: Ledger, action: string, id?: string) {
  const rt = runtime(s);
  if (action === "cancel") {
    const j = rt.jobs.find((j) => j.id === id);
    if (!j) {
      const i = s.investigations?.find(
        (i) => i.id === id && !i.job && ["collecting", "revealed"].includes(i.stage),
      );
      if (!i) throw Error("Unknown job or investigation");
      i.stage = "cancelled";
      log(s, `Cancelled investigation · ${id}`);
      return;
    }
    cancel(s, j);
  } else if (action === "halt" || action === "resume") {
    rt.halted = action === "halt";
    if (rt.halted) {
      for (const i of s.investigations ?? []) if (i.stage !== "complete") i.stage = "cancelled";
      for (const j of rt.jobs) if (j.state === "running") cancel(s, j);
      for (const m of office(s).meetings) if (m.status === "collecting") m.status = "paused";
    }
    log(s, `Runtime · ${action}`);
  } else throw Error("Invalid runtime operation");
}
function expired(m: Meeting, now: number) {
  return m.status === "collecting" && now - m.started > 30 * 60 * 1000;
}
export function recover(s: Ledger, now = Date.now()) {
  const rt = runtime(s);
  for (const a of s.approvals ?? [])
    if (a.status === "running" && now > (a.started ?? a.expires) + 1800000) {
      a.status = "uncertain";
      log(s, `Review interrupted · reconcile manually · ${a.id}`);
    }
  for (const m of office(s).meetings)
    if (expired(m, now)) {
      m.status = "failed";
      log(s, `Meeting expired · ${m.id}`);
    }
  for (const j of rt.jobs) {
    if (j.state === "queued" && now >= j.expires) {
      cancel(s, j, now);
      continue;
    }
    if (j.state !== "running" || now < (j.lease ?? 0)) continue;
    const m = office(s).meetings.find((m) => m.id === j.meeting);
    if (m?.status === "collecting") m.status = "failed";
    const q = s.requests.find((r) => r.receipt && r.receipt === j.receipt);
    if (q?.draft?.state === "running") q.draft = { state: "failed", text: "" };
    j.state = m?.status === "complete" || q?.draft?.state === "ready" ? "completed" : "uncertain";
    j.finished = now;
    for (const i of s.investigations ?? [])
      if (i.job === j.id && i.stage !== "complete") i.stage = "cancelled";
    log(s, `Lease expired · ${j.state} · ${j.id}`);
  }
  const activeReceipts = new Set(
    rt.jobs
      .filter((j) => j.receipt && ["running", "queued"].includes(j.state))
      .map((j) => j.receipt),
  );
  for (const q of s.requests)
    if (q.draft?.state === "running" && !activeReceipts.has(q.receipt)) {
      q.draft = { state: "failed", text: "" };
      log(s, `Orphaned draft · ${q.id}`);
    }
}
export function claim(s: Ledger, worker: string, now = Date.now(), id?: string) {
  const r = runtime(s);
  recover(s, now);
  if (r.halted) return;
  const busy = r.jobs.filter((j) => j.state === "running");
  if (busy.length >= 2) return;
  const occupied =
    office(s).meetings.some((m) => m.status === "collecting") ||
    busy.some((j) => j.kind !== "draft");
  const jobs = r.jobs
    .filter(
      (j) =>
        j.state === "queued" &&
        (!id || j.id === id) &&
        j.runAt <= now &&
        (!occupied || j.kind === "draft"),
    )
    .sort((a, b) => b.priority - a.priority || a.created - b.created);
  for (const j of jobs) {
    if (
      (j.kind === "scheduled" && office(s).schedule === "off") ||
      j.seats.some((n) => !available(s, n))
    ) {
      cancel(s, j, now);
      continue;
    }
    j.state = "running";
    j.owner = worker;
    j.lease = now + 90000;
    j.attempt++;
    log(s, `Started · ${j.id} · attempt ${j.attempt}`);
    return structuredClone(j);
  }
}
export function schedule(s: Ledger, now: number) {
  const c = office(s);
  if (
    s.plan &&
    duePlan(s, now) &&
    runtime(s).jobs.filter((j) => ["running", "queued"].includes(j.state)).length < 100
  ) {
    const day = new Date(now).toISOString().slice(0, 10);
    const plan = s.plan;
    enqueue(
      s,
      {
        key: `review:${plan.id}:${day}`,
        topic: plan.brief,
        mode: "independent",
        kind: "investigation",
        plan: structuredClone(plan),
        seats: plan.seats,
        priority: 7,
      },
      now,
    );
    plan.last = day;
  }
  if (
    runtime(s).jobs.filter((j) => j.state === "queued" || j.state === "running").length < 100 &&
    !runtime(s).halted &&
    due(c, new Date(now))
  ) {
    const day = new Date(now).toISOString().slice(0, 10);
    const job = enqueue(
      s,
      {
        key: `daily:${day}`,
        kind: "scheduled",
        topic: `${agenda(c.schedule)} Review commitments, blockers and proactive opportunities with owners. Flag director decisions.`,
        mode: "independent",
        seats: roster(s).map((r) => r.name),
        priority: 8,
        maxAttempts: 2,
      },
      now,
    );
    c.lastDay = day;
    return job;
  }
}
export async function runNext(worker: string, id?: string) {
  const job = await edit((s) => claim(s, worker, Date.now(), id));
  if (!job) return false;
  const timer = setInterval(() => {
    void edit((s) => {
      const j = runtime(s).jobs.find((x) => x.id === job.id);
      if (
        j?.state === "running" &&
        j.owner === worker &&
        j.attempt === job.attempt &&
        (j.lease ?? 0) > Date.now()
      )
        j.lease = Date.now() + 90000;
    }).catch(() =>
      process.stderr.write(`${new Date().toISOString()} [ERROR] runtime: lease refresh failed\n`),
    );
  }, 20000);
  let failure = false;
  try {
    if (job.kind === "investigation") await investigateJob(job);
    else if (job.kind === "draft") {
      const assignment = await edit((s) => {
        guard(s, "execute");
        return prepare(s, job);
      });
      await complete(assignment);
    } else
      await convene(
        job.topic,
        job.mode,
        job.kind === "scheduled",
        undefined,
        job.seats,
        false,
        job.id,
        job.decision,
      );
  } catch {
    failure = true;
  } finally {
    clearInterval(timer);
  }
  await edit((s) => {
    const j = runtime(s).jobs.find((x) => x.id === job.id);
    if (j?.state !== "running" || j.owner !== worker || j.attempt !== job.attempt) return;
    if ((j.lease ?? 0) <= Date.now()) {
      recover(s);
      return;
    }
    if (
      failure &&
      j.kind !== "draft" &&
      j.attempt < j.maxAttempts &&
      !runtime(s).halted &&
      Date.now() + 60000 < j.expires
    ) {
      j.state = "queued";
      j.runAt = Date.now() + 30000 * j.attempt;
      delete j.meeting;
    } else {
      j.state = failure ? "failed" : "completed";
      j.finished = Date.now();
      if (failure) {
        j.error =
          j.kind === "investigation"
            ? "Incomplete investigation. Check repository bindings, local model availability, evidence citations and seat reports."
            : "Incomplete execution. Check provider, policy and inputs.";
        const q = s.requests.find((q) => q.receipt && q.receipt === j.receipt);
        if (q?.draft?.state === "running") q.draft = { state: "failed", text: "" };
        if (j.kind === "scheduled") office(s).lastRevision = -1;
      }
    }
    log(s, `Job · ${j.state} · ${j.id}`);
  });
  return true;
}

export async function heartbeat() {
  await read();
  await transaction(root(), true, (run) =>
    run(
      "INSERT INTO plenum_beat(org,stamp) VALUES($1,$2) ON CONFLICT(org) DO UPDATE SET stamp=excluded.stamp",
      org(),
      String(Date.now()),
    ),
  );
}
export async function tick(worker: string) {
  await actor.run(`worker:${worker}`, async () => {
    const s = await read(),
      now = Date.now(),
      jobs = s.runtime?.jobs ?? [];
    const scheduled = duePlan(s, now) || (!s.runtime?.halted && due(office(s), new Date(now)));
    if (
      scheduled ||
      jobs.some(
        (j) =>
          (j.state === "running" && (j.lease ?? 0) <= now) ||
          (j.state === "queued" && j.expires <= now),
      ) ||
      office(s).meetings.some((m) => expired(m, now)) ||
      s.requests.some((q) => q.draft?.state === "running") ||
      s.approvals?.some((a) => a.status === "running" && now > (a.started ?? a.expires) + 1800000)
    ) {
      await edit((state) => recover(state, now));
      if (scheduled) await edit((state) => schedule(state, now));
    }
    if (
      !s.runtime?.halted &&
      (jobs.some((j) => j.state === "queued" && j.runAt <= now) || scheduled)
    )
      await runNext(worker);
  });
}
