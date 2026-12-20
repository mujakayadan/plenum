import Link from "next/link";
import { org, read } from "@/lib/ledger";
import { office } from "@/lib/meet";
import { chairFor, operations } from "@/lib/operations";
import { paper } from "@/lib/paper";
import { roster } from "@/lib/roles";
import { taskList } from "@/lib/tasks";
import { MapView } from "./map";
import { Frame, Money } from "./ui";
export const dynamic = "force-dynamic";
export default async function Home() {
  const s = await read(),
    c = office(s),
    roles = roster(s),
    latest = c.meetings[0],
    chair = chairFor(s);
  return (
    <Frame org={org()}>
      <div className="row intro">
        <div>
          <small>Executive Virtual Personas · {roles.length} seats</small>
          <h1>Observatory</h1>
        </div>
        <span className="badge">Schedule · {c.schedule}</span>
      </div>
      <p>
        <Link href="/operations#tasks">
          Review executive tasks · {taskList(s).filter((t) => t.state === "proposed").length}{" "}
          proposed
        </Link>
      </p>
      <div className="grid">
        <div>
          <section>
            <div className="row">
              <h2>Executive network</h2>
              <small>
                {latest?.status ?? "Standby"} · {chair} chair
              </small>
            </div>
            <MapView meeting={latest} roles={roles} chair={chair} />
            <p className="muted">
              Live updates. First opinions stay sealed while the round is collecting.
            </p>
          </section>
          <section>
            <h2>Meetings</h2>
            {!latest && <p>Convene the cabinet in your harness.</p>}
            {c.meetings.slice(0, 40).map((m) => (
              <article key={m.id}>
                <div className="row">
                  <strong>
                    {m.mode} · {m.status}
                  </strong>
                  <time>{new Date(m.started).toISOString().slice(0, 16)} UTC</time>
                </div>
                <p>{m.brief.split("\nOrganization preferences:")[0]}</p>
                <small>
                  {m.chair ?? "Neutral"} chair · {m.sealed.length}/{m.seats.length} sealed
                </small>
                {m.status === "complete" && (
                  <>
                    {m.quality && (
                      <section>
                        <h3>Decision · {m.quality.selected}</h3>
                        <a
                          download="main.tex"
                          href={`data:application/x-tex;charset=utf-8,${encodeURIComponent(paper(m))}`}
                        >
                          Download internal research draft (LaTeX)
                        </a>
                        <p>
                          {m.quality.reasons.length
                            ? `Escalated · ${m.quality.reasons.join(", ")}`
                            : "Evidence exchange resolved the decision"}
                        </p>
                        {m.quality.director.length > 0 && (
                          <p>Director review · {m.quality.director.join(", ")}</p>
                        )}
                        <p>
                          {m.quality.spec.metric} · {m.quality.spec.direction}{" "}
                          {m.quality.spec.target} · due {m.quality.due.slice(0, 10)}
                        </p>
                        <p>
                          {m.quality.measured
                            ? `${m.quality.measured.met ? "Met" : "Missed"} · ${m.quality.measured.value} · ${m.quality.measured.evidence}`
                            : Date.now() > Date.parse(m.quality.due)
                              ? "Overdue · unmeasured"
                              : "Pending measurement"}
                        </p>
                        {m.original?.map((p) => (
                          <p key={p.name}>
                            {p.name} · {p.ballot?.choice} →{" "}
                            {m.exchange?.find((x) => x.name === p.name)?.ballot?.choice} →{" "}
                            {m.positions.find((x) => x.name === p.name)?.ballot?.choice}
                          </p>
                        ))}
                      </section>
                    )}
                    {m.exchange?.map((p) => (
                      <details key={`exchange-${p.name}`}>
                        <summary>
                          {p.name} · After exchange · {p.ballot?.concern}
                        </summary>
                        <p>{p.text}</p>
                      </details>
                    ))}
                    {m.original?.map((p) => (
                      <details key={`first-${p.name}`}>
                        <summary>{p.name} · Initial finding</summary>
                        <p>{p.text}</p>
                      </details>
                    ))}
                    {m.challenges?.map((c) => (
                      <p key={c.name}>
                        {c.name} → {c.target} · {c.text}
                      </p>
                    ))}
                    {m.positions.map((p) => (
                      <details key={p.name}>
                        <summary>
                          {p.name} · {p.model}
                        </summary>
                        <p>{p.text}</p>
                      </details>
                    ))}
                    {m.review && <p>Challenge · {m.review}</p>}
                    {m.replies?.map((r) => (
                      <details key={r.name}>
                        <summary>{r.name} · reply</summary>
                        <p>{r.text}</p>
                      </details>
                    ))}
                    <p>{m.summary}</p>
                    {m.outcome && <p>Outcome · {m.outcome}</p>}
                  </>
                )}
                {m.sources?.map((src) => (
                  <p key={src.name}>
                    {src.name} · <code>{src.commit}</code>
                  </p>
                ))}
                <code>{m.id}</code>
              </article>
            ))}
          </section>
        </div>
        <div>
          <section>
            <h2>Conversations</h2>
            {s.conversation?.slice(0, 50).map((m) => (
              <article key={m.id}>
                <small>
                  Harness report · {m.from} → {m.to}
                </small>
                <p>{m.text}</p>
                <time>{m.at}</time>
                <p>
                  {m.parent && `Reply to ${m.parent}`}
                  {m.ack ? " · Acknowledged" : m.due ? ` · Due ${m.due}` : ""}
                </p>
                <code>{m.id}</code>
              </article>
            ))}
            {operations(s)
              .notes.filter((n) => n.kind === "message")
              .map((n) => (
                <article key={n.at + n.text}>
                  <small>
                    Director relay · {n.from} → {n.scope}
                  </small>
                  <p>{n.text}</p>
                </article>
              ))}
            {latest?.positions.map((p) => (
              <article key={p.name}>
                <small>
                  {p.name} → Chair · {latest.mode}
                </small>
                <p>{p.text}</p>
              </article>
            ))}
            {!latest?.positions.length && (
              <p className="muted">
                Published positions will appear here after a completed meeting.
              </p>
            )}
          </section>
          <section>
            <h2>Decisions</h2>
            {!s.requests.length && !s.approvals?.length && <p>No requests yet.</p>}
            {s.approvals?.map((a) => (
              <article key={a.id}>
                {a.fields.op} · {a.status}
                <p>
                  <code>{a.id}</code>
                </p>
              </article>
            ))}
            {s.requests.map((q) => (
              <article key={q.id}>
                <b>{q.terms.recipient}</b> · {q.status} · <Money cents={q.terms.cents} />
                <p>{q.terms.artifact}</p>
                <code>{q.id}</code>
              </article>
            ))}
          </section>
          <section>
            <h2>Timeline</h2>
            <div className="history">
              {s.events.slice(0, 80).map((e) => (
                <article key={e.at + e.summary}>
                  <time>{e.at}</time>
                  <p>{e.summary}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </Frame>
  );
}
