import { randomUUID } from "node:crypto";
import { inspect, pin, type Reference, type Source, scope } from "./evidence.ts";
import { assignments, type ProjectReview, project, projectFields } from "./initiative.ts";
import { assess, objection, reviseFormat, slate } from "./judgment.ts";
import { digest, edit, type Ledger, log, read } from "./ledger.ts";
import { office, type Position, type Usage } from "./meet.ts";
import { coaching } from "./operations.ts";
import { guard, policy } from "./policy.ts";
import { available, roles, roster } from "./roles.ts";
import type { Tool } from "./rpc.ts";
import { actor } from "./store.ts";
import { proposals, recordTasks, taskFormat } from "./tasks.ts";
import { origins, visibility } from "./visibility.ts";

type Dossier = {
  challenge?: string;
  revised?: Position;
  operator?: string;
  name: string;
  reads: Reference[];
  calls: number;
  report?: Position;
};
export type Investigation = {
  project: ProjectReview;
  id: string;
  brief: string;
  sources: Source[];
  version: number;
  started: number;
  expires: number;
  job?: string;
  usage?: Usage[];
  stage: "collecting" | "revealed" | "complete" | "cancelled";
  seats: Dossier[];
};
type Fields = Record<string, string>;
export function seatsFor(value: string) {
  const seats = value.split(",").map((n) => n.trim());
  if (
    seats.length < 2 ||
    seats.length > roles.length ||
    new Set(seats).size !== seats.length ||
    !seats.every((n) => roles.some((r) => r.name === n))
  )
    throw Error("Select distinct executive seats");
  return seats;
}
function check(s: Ledger, seats: string[]) {
  guard(s, "meet");
  if (seats.length > policy(s).seats || !seats.every((n) => available(s, n)))
    throw Error("Check active seats and policy");
}
function current(s: Ledger, id: string, job?: string) {
  const record = s.investigations?.find((i) => i.id === id);
  if (
    !record ||
    record.job !== job ||
    record.version !== policy(s).version ||
    record.expires <= Date.now() ||
    !["collecting", "revealed"].includes(record.stage)
  )
    throw Error("Investigation unavailable");
  check(
    s,
    record.seats.map((r) => r.name),
  );
  if (
    job &&
    !s.runtime?.jobs.some(
      (j) =>
        j.id === job &&
        j.state === "running" &&
        j.plan?.version === policy(s).version &&
        (j.lease ?? 0) > Date.now(),
    )
  )
    throw Error("Investigation lease unavailable");
  return record;
}
export async function open(
  brief: string,
  repos: string,
  seats: string[],
  job?: { id: string; binding: string },
  operators?: string[],
  options: {
    stage?: string | undefined;
    purpose?: string | undefined;
    signals?: string | undefined;
    approvedOrigins?: string | undefined;
  } = {},
) {
  if (!brief.trim() || brief.length > 1800) throw Error("Supply a brief");
  if (!job && !operators && actor.getStore()?.startsWith("operator:"))
    throw Error("Supply registered operators for each seat");
  const initial = await read();
  check(initial, seats);
  const version = policy(initial).version;
  const goals = project(brief, options.stage, options.purpose);
  const sources = await pin(repos);
  if (job && job.binding !== scope(sources)) throw Error("Approved repository mapping changed");
  const slugs = await origins(sources, options.signals);
  if (job && slugs.join(",") !== (options.approvedOrigins ?? ""))
    throw Error("GitHub origin changed");
  const metrics = await visibility(initial, sources, slugs);
  return edit((s) => {
    check(s, seats);
    if (policy(s).version !== version) throw Error("Policy changed");
    const full = seats.length === roster(s).length;
    const past = office(s).meetings.find(
      (m) => m.status === "complete" && m.sources && scope(m.sources) === scope(sources),
    );
    const review: ProjectReview = {
      ...goals,
      full,
      visibility: metrics,
      ...(past
        ? {
            previous: {
              id: past.id,
              summary: past.summary.slice(0, 1200),
              ...(past.outcome ? { outcome: past.outcome.slice(0, 400) } : {}),
            },
          }
        : {}),
    };
    s.investigations ??= [];
    if (
      s.investigations.filter(
        (i) => i.expires > Date.now() && ["revealed", "collecting"].includes(i.stage),
      ).length >= 8
    )
      throw Error("Investigation limit");
    if (
      operators &&
      (operators.length !== seats.length ||
        new Set(operators).size !== seats.length ||
        operators.some(
          (id) =>
            !policy(s).principals.some(
              (p) => p.id === id && !p.revoked && p.expires > Date.now() && p.role === "operator",
            ),
        ))
    )
      throw Error("Assign a distinct active operator to each seat");

    const record: Investigation = {
      project: review,
      version: policy(s).version,
      id: randomUUID(),
      brief,
      sources,
      started: Date.now(),
      expires: Date.now() + 3600000,
      ...(job ? { job: job.id } : {}),
      stage: "collecting",
      seats: seats.map((name, index) => ({
        name,
        reads: [],
        calls: 0,
        ...(operators?.[index] ? { operator: operators[index] } : {}),
      })),
    };
    s.investigations.unshift(record);
    current(s, record.id, job?.id);
    log(s, `Investigation opened · ${record.id}`);
    return {
      id: record.id,
      brief,
      sources,
      project: review,
      assignments: assignments(seats, full).map((a, i) => ({
        ...a,
        lessons: coaching(s, a.name),
        ...(full ? { challengeTarget: seats[(i + 1) % seats.length], reviseFormat } : {}),
      })),
    };
  });
}
function seatFor(record: Investigation, name: string) {
  const seat = record.seats.find((r) => r.name === name);
  if (seat?.operator && actor.getStore() !== `operator:${seat.operator}`)
    throw Error("Seat belongs to another operator");
  if (!seat || seat.report || record.stage !== "collecting" || seat.calls >= 32)
    throw Error("Seat unavailable or evidence budget exhausted");
  return seat;
}
export async function evidence(id: string, seat: string, f: Fields, job?: string) {
  const request = randomUUID();
  const args = {
    repo: f.repo,
    path: f.path,
    line: Number(f.line ?? 1),
    filter: f.filter,
    offset: Number(f.offset ?? 0),
  };
  const fingerprint = digest([id, seat, args]);
  for (let attempt = 1; attempt <= 2; attempt++) {
    const trace = `Git evidence · ${request} · attempt ${attempt} · ${fingerprint}`;
    let retry = false;
    try {
      const source = await edit((s) => {
        const record = current(s, id, job);
        const source = record.sources.find((r) => r.name === args.repo);
        if (!source) throw Error("Outside investigation scope");
        seatFor(record, seat).calls++;
        log(s, `${trace} · requested · ${id} · ${seat} · ${source.name}@${source.commit}`);
        return source;
      });
      const data = await inspect(source, args.path, args.line, args.filter, args.offset).catch(
        (error: unknown) => {
          retry =
            attempt === 1 &&
            error instanceof Error &&
            "code" in error &&
            ["EAGAIN", "EBUSY", "ETIMEDOUT"].includes(String(error.code));
          throw error;
        },
      );
      await edit((s) => {
        const record = current(s, id, job);
        const target = record.seats.find((r) => r.name === seat);
        if (
          !target ||
          target.report ||
          record.stage !== "collecting" ||
          !record.sources.some(
            (r) =>
              r.name === source.name && r.commit === source.commit && r.binding === source.binding,
          )
        )
          throw Error("Seat closed");
        if (data.reference) target.reads.push(data.reference);
        log(s, `${trace} · verified · ${data.reference?.blob ?? "list"}`);
      });
      return data;
    } catch (error) {
      await edit((s) => log(s, `${trace} · ${retry ? "retry" : "stopped"}`));
      if (!retry) throw error;
    }
  }
  throw Error("Evidence unavailable");
}
export async function submit(
  id: string,
  seat: string,
  text: string,
  model: string,
  tasks: string,
  job?: string,
  revise = false,
) {
  return edit((s) => {
    const record = current(s, id, job),
      d = record.seats.find((r) => r.name === seat);
    if (d?.operator && actor.getStore() !== `operator:${d.operator}`)
      throw Error("Seat belongs to another operator");
    if (
      !d ||
      (revise
        ? !record.project.full ||
          record.stage !== "revealed" ||
          d.revised ||
          !record.seats.every((s) => s.challenge)
        : d.report || record.stage !== "collecting") ||
      !text.trim() ||
      text.length > 4000
    )
      throw Error("Invalid report or duplicate");
    const refs = [...text.matchAll(/\[([a-z0-9-]+):([^:\]\n]+):(\d+)\]/g)];
    if (
      !refs.length ||
      refs.some(
        ([, repo, path, n]) =>
          !d.reads.some(
            (r) => r.repo === repo && r.path === path && r.start <= Number(n) && r.end >= Number(n),
          ),
      ) ||
      record.sources.some((src) => !refs.some((r) => r[1] === src.name))
    )
      throw Error("Cite a read line in each repository as [alias:path:line]");
    if (record.project.full) assess(text, revise);
    const position = { name: seat, text, model, tasks: proposals(JSON.parse(tasks)) };
    if (revise) d.revised = position;
    else d.report = position;
    if (record.seats.every((r) => r.report)) record.stage = "revealed";
    log(s, `Investigation ${revise ? "revised" : "sealed"} · ${seat} · ${id}`);
    return { id, stage: record.stage };
  });
}
export async function challenge(id: string, seat: string, text: string, job?: string) {
  return edit((s) => {
    const record = current(s, id, job);
    const d = record.seats.find((r) => r.name === seat);
    if (
      !record.project.full ||
      record.stage !== "revealed" ||
      !d ||
      d.challenge ||
      (d.operator && actor.getStore() !== `operator:${d.operator}`)
    )
      throw Error("Peer review unavailable");
    d.challenge = objection(text);
    log(s, `Peer objection · ${seat} · ${id}`);
    return { id, target: record.seats[(record.seats.indexOf(d) + 1) % record.seats.length]?.name };
  });
}
function challenges(record: Investigation) {
  return record.seats.map((d, i) => ({
    name: d.name,
    target: record.seats[(i + 1) % record.seats.length]?.name ?? "",
    text: d.challenge ?? "",
  }));
}
export async function reveal(id: string, job?: string) {
  const record = current(await read(), id, job);
  if (record.stage !== "revealed") throw Error("Positions are sealed");
  return record.seats.map((s) => s.report);
}
export async function feedback(id: string) {
  const record = current(await read(), id);
  if (record.stage !== "revealed" || !record.seats.every((s) => s.challenge))
    throw Error("Peer objections sealed");
  return {
    challenges: challenges(record),
    proposals: slate(record.seats.flatMap((s) => (s.report ? [s.report] : []))),
    revised: record.seats.flatMap((s) => (s.revised ? [s.revised] : [])),
  };
}
export async function finish(id: string, review: string, summary: string, job?: string) {
  return edit((s) => {
    const record = current(s, id, job);
    if (
      record.stage !== "revealed" ||
      !review.trim() ||
      !summary.trim() ||
      review.length > 8000 ||
      summary.length > 8000
    )
      throw Error("Require all reports, challenge and synthesis");
    const seats = record.seats.map((r) => r.name);
    const original = record.seats.flatMap((r) => (r.report ? [r.report] : []));
    const positions = record.project.full
      ? record.seats.flatMap((r) => (r.revised ? [r.revised] : []))
      : original;
    if (positions.length !== seats.length) throw Error("Require peer challenges and revisions");
    const c = office(s);
    c.meetings.unshift({
      id,
      brief: record.brief,
      mode: "investigation",
      started: record.started,
      status: "complete",
      chair: job ? "Local chair" : "Harness chair",
      seats,
      sealed: seats,
      ...(record.project.full ? { original, challenges: challenges(record) } : {}),
      positions,
      review,
      summary,
      sources: record.sources,
      project: record.project,
      ...(record.usage ? { usage: record.usage } : {}),
    });
    if (job) {
      const j = s.runtime?.jobs.find((j) => j.id === job);
      if (j) j.meeting = id;
    }
    record.stage = "complete";
    recordTasks(s, id, positions);
    c.revision++;
    log(s, `Investigation complete · ${id}`);
    return { id, stage: record.stage };
  });
}
export const investigate: Tool = {
  description:
    "Open a scoped Git review. Give each seat its own context. List and read committed evidence, submit cited findings, reveal after quorum, then for full reviews challenge the assigned peer, fetch feedback and revise before close. No arbitrary paths or commands.",
  fields: {
    ...projectFields,
    signals: "github for read-only metadata and aggregate traffic via Tickit",
    event: "release, feedback, incident or competitor for an approved event plan",
    action:
      "probe, scan, event, open, list, read, submit, reveal, challenge, feedback, revise or close",
    brief: "Decision question",
    repos: "Comma-separated registered Git aliases",
    seats: "Omit for all active executives. Specify names for a focused committee",
    operators: "Comma-separated enrolled operator IDs in seat order",
    id: "Investigation ID",
    seat: "Assigned executive",
    repo: "One alias",
    path: "Exact listed path",
    line: "First line",
    filter: "Path substring",
    offset: "List offset",
    tasks: `Required JSON string on submit and revise. ${taskFormat}`,
    text: "Report with [alias:path:line] for each repository",
    review: "Challenge and dissent",
    summary: "Board synthesis",
  },
  required: ["action"],
  async run(f) {
    const id = f.id ?? "",
      seat = f.seat ?? "";
    try {
      switch (f.action) {
        case "event": {
          const { enqueue } = await import("./runtime.ts");
          const event = f.event ?? "";
          if (!["release", "feedback", "incident", "competitor"].includes(event))
            throw Error("Choose an event");
          return edit((s) => {
            guard(s, "queue");
            const plan = s.plan;
            if (plan?.schedule !== "event" || plan.id !== id || plan.version !== policy(s).version)
              throw Error("No matching approved event plan");
            const key = `event:${id}:${event}:${new Date().toISOString().slice(0, 10)}`;
            const job = enqueue(s, {
              key,
              topic: plan.brief,
              kind: "investigation",
              plan: { ...plan, event },
              seats: plan.seats,
              mode: "independent",
            });
            return { id: job.id, state: job.state };
          });
        }
        case "scan": {
          const state = await read();
          guard(state, "research");
          if (f.signals !== "github") throw Error("Specify signals=github");
          const sources = await pin(f.repos ?? "");
          const data = await visibility(state, sources, await origins(sources, f.signals));
          await edit((s) => {
            guard(s, "research");
            if (policy(s).version !== policy(state).version) throw Error("Policy changed");
            log(s, `Visibility scan · ${sources.map((t) => t.name).join(",")} · ${digest(data)}`);
          });
          return data;
        }
        case "probe": {
          guard(await read(), "meet");
          const sources = await pin(f.repos ?? "");
          return await Promise.all(
            sources.map(async (src) => {
              const result = await inspect(src);
              const file = result.files?.find((path) => path === "README.md") ?? result.files?.[0];
              if (!file) throw Error("No eligible Git evidence");
              const sample = await inspect(src, file);
              return {
                repo: src.name,
                commit: src.commit,
                files: result.total,
                blob: sample.reference?.blob,
              };
            }),
          );
        }
        case "open":
          return await open(
            f.brief ?? "",
            f.repos ?? "",
            seatsFor(
              f.seats ??
                roster(await read())
                  .map((r) => r.name)
                  .join(","),
            ),
            undefined,
            f.operators?.split(",").map((id) => id.trim()),
            f,
          );
        case "list":
          return evidence(id, seat, { ...f, path: "" });
        case "read":
          if (!f.path) throw Error("Select a path");
          return evidence(id, seat, f);
        case "submit":
          return await submit(id, seat, f.text ?? "", "Harness attribution", f.tasks ?? "");
        case "challenge":
          return challenge(id, seat, f.text ?? "");
        case "feedback":
          return feedback(id);
        case "revise":
          return submit(
            id,
            seat,
            f.text ?? "",
            "Harness attribution",
            f.tasks ?? "",
            undefined,
            true,
          );
        case "reveal":
          return await reveal(id);
        case "close":
          return await finish(id, f.review ?? "", f.summary ?? "");
        default:
          throw Error("Unknown investigation operation");
      }
    } catch (error) {
      if (
        [
          "submit",
          "challenge",
          "feedback",
          "revise",
          "reveal",
          "close",
          "probe",
          "scan",
          "open",
          "event",
        ].includes(f.action ?? "")
      )
        await edit((s) => log(s, `Investigation stopped · ${f.action} · ${digest([id, seat])}`));
      throw error;
    }
  },
};
