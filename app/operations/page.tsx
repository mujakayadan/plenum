import { org, read } from "@/lib/ledger";
import { operations, performance, ready } from "@/lib/operations";
import { available, roles } from "@/lib/roles";
import { taskList } from "@/lib/tasks";
import { Portfolio } from "../portfolio";
import { Frame } from "../ui";
import ActionList from "./action-list";
import Scenarios from "./scenarios";
export const dynamic = "force-dynamic";
export default async function Workforce() {
  const s = await read(),
    o = operations(s);
  return (
    <Frame org={org()}>
      <h1>Workforce</h1>
      <p>Executive mandates, open work and department memory</p>
      <ActionList items={taskList(s)} />
      <Portfolio />
      <div className="grid">
        <div>
          <section>
            <h2>Cabinet</h2>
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
                <p>
                  {r.metric} · {r.counter}
                </p>
              </details>
            ))}
          </section>
          <section>
            <h2>Assignments</h2>
            {s.requests.map((q) => (
              <article id={`assignment-${q.id}`} key={q.id}>
                <small>
                  {q.terms.recipient} · {q.status} · {q.terms.deadline ?? "No deadline"}
                </small>
                <p>{q.terms.artifact}</p>
                <p>{q.terms.criteria}</p>
                {!ready(s, q) && <p>Waiting on {q.terms.dependsOn}</p>}
                <small>{q.draft?.state}</small>
                <p style={{ whiteSpace: "pre-wrap" }}>{q.draft?.text}</p>
                {q.review && (
                  <p>
                    {q.review.accepted ? "Accepted" : "Returned"} · {q.review.note}
                  </p>
                )}
              </article>
            ))}
          </section>
          <Scenarios />
        </div>
        <div>
          <section>
            <h2>Performance</h2>
            {performance(s).map((p) => (
              <article key={p.role.name}>
                <b>{p.role.name}</b> · {p.accepted}/{p.reviewed} accepted · {p.overdue} overdue ·{" "}
                {p.coaching.recommendation}
              </article>
            ))}
          </section>
          <section>
            <h2>Memory</h2>
            {o.notes.map((n) => (
              <article key={n.at + n.text}>
                <small>
                  {n.kind} · {n.from} → {n.scope}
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
