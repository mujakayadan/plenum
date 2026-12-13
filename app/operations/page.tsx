import Link from "next/link";
import { report } from "@/lib/finance";
import { org, read } from "@/lib/ledger";
import { chairFor, operations, performance, ready } from "@/lib/operations";
import { available, roles, roster } from "@/lib/roles";
import Refresh from "../refresh";
import { Frame, Input, Money, Op } from "../ui";
import Scenarios from "./scenarios";
export const dynamic = "force-dynamic";
function Form({
  action,
  label,
  children,
}: {
  action: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <form action="/api/office" method="post">
      <input type="hidden" name="action" value={action} />
      {children}
      <Input label="Director key" name="key" kind="password" />
      <Op name="manage">{label}</Op>
    </form>
  );
}
async function Portfolio() {
  const names = new Set([
    org(),
    ...(process.env.EVP_PORTFOLIO ?? "")
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean),
  ]);
  if (names.size < 2) return null;
  return (
    <section>
      <h2>Portfolio · current month</h2>
      {
        await Promise.all(
          [...names].map(async (n) => {
            try {
              const s = await read(n),
                t = report(s).total;
              return (
                <article key={n} className="row">
                  <strong>{n}</strong>
                  {
                    s.requests.filter((q) => q.status === "pending" && q.terms.expires > Date.now())
                      .length
                  }{" "}
                  pending · <Money cents={t.actual} /> spent · <Money cents={t.reserved} /> reserved
                </article>
              );
            } catch {
              return <p key={n}>Workspace unavailable</p>;
            }
          }),
        )
      }
    </section>
  );
}
export default async function Operations({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await read(),
    o = operations(s),
    active = roster(s),
    work = s.requests.filter((q) => q.terms.action === "assign");
  const options = active.map((r) => <option key={r.name}>{r.name}</option>);
  return (
    <Frame market={false} org={org()}>
      <Refresh />
      <div className="row intro">
        <div>
          <small>
            {active.length} active departments · {chairFor(s)} chair
          </small>
          <h1>Operations</h1>
        </div>
        <Link className="button" href="/#decisions">
          Director decisions →
        </Link>
      </div>
      {(await searchParams).error && (
        <p role="alert" className="error">
          Change declined. Check the key, active work and selection. Keep at least two seats active.
        </p>
      )}
      <Portfolio />
      <Scenarios />
      <div className="grid">
        <div>
          <section>
            <h2>Work queue</h2>
            {!work.length && <p>Assign a brief in Forum to track delivery here.</p>}
            {work.map((q) => (
              <article key={q.id}>
                <small>
                  {q.terms.recipient} · {q.status} · {q.terms.deadline ?? "No deadline"}
                </small>
                <p>{q.terms.artifact}</p>
                {q.terms.criteria && <p>Criteria · {q.terms.criteria}</p>}
                {q.terms.dependsOn && (
                  <p>
                    Prerequisite {ready(s, q) ? "accepted" : "blocked"} · {q.terms.dependsOn}
                  </p>
                )}
                <code>{q.id}</code>
                {q.draft && (
                  <>
                    <strong>Draft · {q.draft.state}</strong>
                    <p>{q.draft.text}</p>
                  </>
                )}
                {q.review ? (
                  <p>
                    {q.review.accepted ? "Accepted" : "Returned"} · {q.review.note}
                  </p>
                ) : (
                  q.status === "executed" &&
                  q.draft?.state !== "running" && (
                    <Form action="review" label="Record final review">
                      <input type="hidden" name="id" value={q.id} />
                      <label>
                        Decision
                        <select name="result">
                          <option value="return">Return for a new proposal</option>
                          {(!q.draft || q.draft.state === "ready") && (
                            <option value="accept">Accept delivery</option>
                          )}
                        </select>
                      </label>
                      <Input
                        name="note"
                        kind="area"
                        label="Evidence of delivery or changes required"
                        limit={800}
                      />
                    </Form>
                  )
                )}
              </article>
            ))}
          </section>
          <section>
            <h2>Performance</h2>
            <p>Accepted deliveries / reviewed assignments · overdue work uses UTC dates.</p>
            {performance(s).map((p) => (
              <article key={p.role.name} className="row">
                <strong>{p.role.name}</strong>
                <span>
                  {p.accepted} / {p.reviewed} · {p.overdue} overdue
                </span>
              </article>
            ))}
          </section>
        </div>
        <div>
          <section>
            <h2>Cabinet</h2>
            <Form action="chair" label="Set meeting chair">
              <label>
                Chair
                <select name="chair" defaultValue={chairFor(s)}>
                  <option>Neutral</option>
                  {options}
                </select>
              </label>
            </Form>
            <p>
              Suspension blocks new work. Dismissal also rejects pending requests and revokes unused
              approvals. Past records remain.
            </p>
            {roles.map((r) => (
              <details key={r.name}>
                <summary>
                  {r.name} ·{" "}
                  {available(s, r.name)
                    ? "Active"
                    : o.dismissed?.includes(r.name)
                      ? "Dismissed"
                      : "Inactive"}
                </summary>
                <p>{r.mandate}</p>
                <Form action="department" label="Apply change">
                  <input type="hidden" name="role" value={r.name} />
                  <label>
                    Seat
                    <select name="state">
                      {available(s, r.name) ? (
                        <>
                          <option value="suspend">Suspend</option>
                          <option value="dismiss">Dismiss</option>
                        </>
                      ) : (
                        <option value="appoint">Appoint</option>
                      )}
                    </select>
                  </label>
                </Form>
              </details>
            ))}
          </section>
          <section>
            <h2>Department memory</h2>
            <p>
              Each scope contributes its latest policy and five recent notes to future briefs.
              Policies guide the model. Messages are relayed by the director.
            </p>
            <Form action="note" label="Save to memory">
              <label>
                Type
                <select name="kind">
                  <option value="lesson">Lesson</option>
                  <option value="policy">Policy</option>
                  <option value="message">Message</option>
                </select>
              </label>
              <label>
                Source for messages
                <select name="from">
                  <option>Director</option>
                  {options}
                </select>
              </label>
              <label>
                Audience
                <select name="scope">
                  <option>Organization</option>
                  {options}
                </select>
              </label>
              <Input name="text" label="Note" kind="area" limit={1000} />
            </Form>
            {o.notes.map((n) => (
              <article key={n.at + n.scope + n.text}>
                <small>
                  {n.at.slice(0, 10)} · {n.kind} · {n.from} → {n.scope}
                </small>
                <p>{n.text}</p>
              </article>
            ))}
          </section>
        </div>
      </div>
    </Frame>
  );
}
