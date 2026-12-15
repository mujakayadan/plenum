import { randomUUID } from "node:crypto";
import { inspect, pin, type Reference, type Source, scope } from "./evidence.ts";
import { edit, type Ledger, log, read } from "./ledger.ts";
import { office, type Position, type Usage } from "./meet.ts";
import { guard, policy } from "./policy.ts";
import { available, roles } from "./roles.ts";
import type { Tool } from "./rpc.ts";

type Dossier = { name: string; reads: Reference[]; calls: number; report?: Position };
export type Investigation = {
  id: string;
  brief: string;
  sources: Source[];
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
) {
  if (!brief.trim() || brief.length > 1800) throw Error("Supply a brief");
  check(await read(), seats);
  const sources = await pin(repos);
  if (job && job.binding !== scope(sources)) throw Error("Approved repository mapping changed");
  return edit((s) => {
    check(s, seats);
    s.investigations ??= [];
    if (
      s.investigations.filter(
        (i) => i.expires > Date.now() && ["revealed", "collecting"].includes(i.stage),
      ).length >= 8
    )
      throw Error("Investigation limit");
    const record: Investigation = {
      id: randomUUID(),
      brief,
      sources,
      started: Date.now(),
      expires: Date.now() + 3600000,
      ...(job ? { job: job.id } : {}),
      stage: "collecting",
      seats: seats.map((name) => ({ name, reads: [], calls: 0 })),
    };
    s.investigations.unshift(record);
    current(s, record.id, job?.id);
    log(s, `Investigation opened · ${record.id}`);
    return {
      id: record.id,
      brief,
      sources,
      assignments: seats.map((n) => roles.find((r) => r.name === n)),
    };
  });
}
function seatFor(record: Investigation, name: string) {
  const seat = record.seats.find((r) => r.name === name);
  if (!seat || seat.report || record.stage !== "collecting" || seat.calls >= 32)
    throw Error("Seat unavailable or evidence budget exhausted");
  return seat;
}
export async function evidence(id: string, seat: string, f: Fields, job?: string) {
  const source = await edit((s) => {
    const record = current(s, id, job);
    const source = record.sources.find((r) => r.name === f.repo);
    if (!source) throw Error("Outside investigation scope");
    seatFor(record, seat).calls++;
    return source;
  });
  const data = await inspect(source, f.path, Number(f.line ?? 1), f.filter, Number(f.offset ?? 0));
  await edit((s) => {
    const record = current(s, id, job);
    const target = record.seats.find((r) => r.name === seat);
    if (!target || target.report || record.stage !== "collecting") throw Error("Seat closed");
    if (data.reference) target.reads.push(data.reference);
  });
  return data;
}
export async function submit(id: string, seat: string, text: string, model: string, job?: string) {
  return edit((s) => {
    const record = current(s, id, job),
      d = record.seats.find((r) => r.name === seat);
    if (!d || d.report || record.stage !== "collecting" || !text.trim() || text.length > 4000)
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
    d.report = { name: seat, text, model };
    if (record.seats.every((r) => r.report)) record.stage = "revealed";
    log(s, `Investigation sealed · ${seat} · ${id}`);
    return { id, stage: record.stage };
  });
}
export async function reveal(id: string, job?: string) {
  const record = current(await read(), id, job);
  if (record.stage !== "revealed") throw Error("Positions are sealed");
  return record.seats.map((s) => s.report);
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
    const positions = record.seats.flatMap((r) => (r.report ? [r.report] : []));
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
      positions,
      review,
      summary,
      sources: record.sources,
      ...(record.usage ? { usage: record.usage } : {}),
    });
    if (job) {
      const j = s.runtime?.jobs.find((j) => j.id === job);
      if (j) j.meeting = id;
    }
    record.stage = "complete";
    c.revision++;
    log(s, `Investigation complete · ${id}`);
    return { id, stage: record.stage };
  });
}
export const investigate: Tool = {
  description:
    "Open a scoped Git review. Give each seat its own context. List and read committed evidence, submit cited findings, reveal after quorum, then close with challenge and synthesis. No arbitrary paths or commands.",
  fields: {
    action: "probe, open, list, read, submit, reveal or close",
    brief: "Decision question",
    repos: "Comma-separated registered Git aliases",
    seats: "Comma-separated executive names",
    id: "Investigation ID",
    seat: "Assigned executive",
    repo: "One alias",
    path: "Exact listed path",
    line: "First line",
    filter: "Path substring",
    offset: "List offset",
    text: "Report with [alias:path:line] for each repository",
    review: "Challenge and dissent",
    summary: "Board synthesis",
  },
  required: ["action"],
  async run(f) {
    const id = f.id ?? "",
      seat = f.seat ?? "";
    switch (f.action) {
      case "probe": {
        guard(await read(), "meet");
        const sources = await pin(f.repos ?? "");
        return Promise.all(
          sources.map(async (src) => {
            const result = await inspect(src);
            return { repo: src.name, commit: src.commit, files: result.total };
          }),
        );
      }
      case "open":
        return open(f.brief ?? "", f.repos ?? "", seatsFor(f.seats ?? ""));
      case "list":
        return evidence(id, seat, { ...f, path: "" });
      case "read":
        if (!f.path) throw Error("Select a path");
        return evidence(id, seat, f);
      case "submit":
        return submit(id, seat, f.text ?? "", "Harness attribution");
      case "reveal":
        return reveal(id);
      case "close":
        return finish(id, f.review ?? "", f.summary ?? "");
      default:
        throw Error("Unknown investigation operation");
    }
  },
};
