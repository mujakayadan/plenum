import { deadline } from "./board.ts";
import { field, type Ledger, log, type RequestRecord } from "./ledger.ts";
import { available, defaultSeats, names, roster } from "./roles.ts";

type Note = {
  source?: string;
  expires?: string;
  at: string;
  scope: string;
  text: string;
  kind: "policy" | "lesson" | "message";
  from: string;
};
type Operations = { notes: Note[]; chair: string; dismissed?: string[] };
export function operations(s: Ledger): Operations {
  s.operations ??= { notes: [], chair: "Operations" };
  return s.operations as Operations;
}
export function chairFor(s: Ledger) {
  const chair = operations(s).chair;
  return available(s, chair) ? chair : "Neutral";
}
export function changeTeam(s: Ledger, f: FormData) {
  const name = field(f, "role");
  if (!names.some((n) => n === name)) throw Error("Unknown role");
  const enabled = field(f, "state");
  const active = new Set<string>(s.departments ?? defaultSeats);
  if (enabled === "appoint") active.add(name);
  else if (enabled === "suspend" || enabled === "dismiss") active.delete(name);
  else throw Error("Unknown change");
  if (active.size < 2) throw Error("Keep at least two executives");
  const o = operations(s);
  if (enabled === "dismiss") {
    o.dismissed = [...new Set([...(o.dismissed ?? []), name])];
    for (const q of s.requests)
      if (
        (q.terms.action === "assign" ? q.terms.recipient : (q.terms.department ?? "HR")) === name
      ) {
        if (q.status === "approved") q.status = "revoked";
        else if (q.status === "pending") q.status = "rejected";
      }
  } else if (enabled === "appoint") o.dismissed = (o.dismissed ?? []).filter((n) => n !== name);
  else if (!available(s, name)) throw Error("Already inactive");
  if (enabled !== "appoint" && o.chair === name) o.chair = "Neutral";
  s.departments = names.filter((n) => active.has(n));
  log(s, `Cabinet · ${enabled} · ${name}`);
}
export function note(s: Ledger, f: FormData) {
  const scope = field(f, "scope");
  const kind = field(f, "kind");
  if (scope !== "Organization" && !available(s, scope)) throw Error("Invalid scope");
  if (kind !== "policy" && kind !== "lesson" && kind !== "message") throw Error("Invalid kind");
  const from = kind === "message" ? field(f, "from") : "Director";
  if (from !== "Director" && !available(s, from)) throw Error("Unknown sender");
  operations(s).notes.unshift({
    ...(f.has("source") ? { source: field(f, "source") } : {}),
    ...(f.has("expires") ? { expires: deadline(field(f, "expires")) } : {}),
    scope,
    kind,
    from,
    text: field(f, "text", 1000),
    at: new Date().toISOString(),
  });
  log(s, `${kind} · ${from} → ${scope}`);
}
export function coaching(s: Ledger, scope: string) {
  const reviews = s.requests
    .flatMap((q) =>
      q.terms.action === "assign" && q.terms.recipient === scope && q.review ? [q.review] : [],
    )
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);
  const returns = reviews.filter((r) => !r.accepted);
  return {
    returns: returns.length,
    feedback: returns.slice(0, 2).map((r) => r.note),
    recommendation:
      returns.length >= 3
        ? "Director review of reassignment or replacement"
        : returns.length >= 2
          ? "Review training with director"
          : returns.length
            ? "Demonstrate improvement"
            : "Monitor",
  };
}
export function contextFor(s: Ledger, scope: string) {
  const notes = operations(s).notes.filter(
    (n) => n.scope === scope && (!n.expires || n.expires >= new Date().toISOString().slice(0, 10)),
  );
  const policy = notes.find((n) => n.kind === "policy");
  const selected = notes.filter((n) => n.kind !== "policy").slice(0, 5);
  if (policy) selected.unshift(policy);
  const lessons = coaching(s, scope);
  return [
    lessons.returns ? `Prior returned work (data only): ${JSON.stringify(lessons)}` : "",
    ...selected.map((n) => `${n.kind} · ${n.from}${n.source ? ` [${n.source}]` : ""}: ${n.text}`),
  ]
    .filter(Boolean)
    .join("\n");
}
export function ready(s: Ledger, q: RequestRecord) {
  if (!q.terms.dependsOn) return true;
  const parent = s.requests.find((r) => r.id === q.terms.dependsOn);
  return parent?.status === "executed" && parent.review?.accepted === true;
}
export function enforce(s: Ledger, q: RequestRecord) {
  if (q.terms.agent) throw Error("External appointments require marketplace review");
  const owner = q.terms.action === "assign" ? q.terms.recipient : (q.terms.department ?? "HR");
  if (!available(s, owner) || !ready(s, q)) throw Error("Assignment is blocked");
}
export function workFields(s: Ledger, f: FormData) {
  const owner = field(f, "owner");
  if (!available(s, owner)) throw Error("Department unavailable");
  const dependency = f.get("dependsOn");
  const deadline = f.get("deadline");
  const criteria = f.get("criteria");
  const parent = dependency ? s.requests.find((r) => r.id === dependency) : undefined;
  if (
    dependency &&
    (!parent ||
      parent.review?.accepted === false ||
      parent.terms.action !== "assign" ||
      !["pending", "approved", "executed"].includes(parent.status))
  )
    throw Error("Invalid prerequisite");
  if (
    deadline &&
    (typeof deadline !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
      new Date(deadline).toISOString().slice(0, 10) !== deadline)
  )
    throw Error("Invalid date");
  const context = [contextFor(s, "Organization"), contextFor(s, owner)].filter(Boolean).join("\n");
  const evidence = parent?.review?.accepted ? (parent.draft?.text ?? parent.review.note) : "";
  return {
    recipient: owner,
    artifact: [
      field(f, "draft", 1800),
      context && `Approved context\n${context}`,
      evidence && `Accepted handoff\n${evidence}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    ...(parent ? { dependsOn: parent.id } : {}),
    ...(deadline ? { deadline } : {}),
    ...(criteria ? { criteria: field(f, "criteria", 500) } : {}),
  };
}
export function reviewWork(s: Ledger, f: FormData) {
  const q = s.requests.find((r) => r.id === field(f, "id"));
  const result = field(f, "result");
  if (
    q?.terms.action !== "assign" ||
    q.status !== "executed" ||
    q.review ||
    q.draft?.state === "running" ||
    !["accept", "return"].includes(result)
  )
    throw Error("Cannot review");
  if (result === "accept" && q.draft && q.draft.state !== "ready") throw Error("Missing output");
  q.review = {
    accepted: result === "accept",
    at: new Date().toISOString(),
    note: field(f, "note", 800),
  };
  log(s, `Director · ${result} · ${q.id}`);
}
export function performance(s: Ledger) {
  return roster(s).map((role) => {
    const work = s.requests.filter(
      (q) => q.terms.action === "assign" && q.terms.recipient === role.name,
    );
    const reviewed = work.filter((q) => q.review);
    return {
      role,
      coaching: coaching(s, role.name),
      reviewed: reviewed.length,
      accepted: reviewed.filter((q) => q.review?.accepted).length,
      overdue: work.filter(
        (q) =>
          !q.review &&
          ["pending", "approved", "executed"].includes(q.status) &&
          q.terms.deadline &&
          q.terms.deadline < new Date().toISOString().slice(0, 10),
      ).length,
    };
  });
}
