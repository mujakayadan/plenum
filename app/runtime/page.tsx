import { escalations, scorecard } from "@/lib/board";
import { backend } from "@/lib/database";
import { org, read } from "@/lib/ledger";
import { office } from "@/lib/meet";
import { recent, signal } from "@/lib/monitor";
import { policy } from "@/lib/policy";
import { Frame, Money } from "../ui";
export const dynamic = "force-dynamic";
export default async function Runtime() {
  const [s, health] = await Promise.all([read(), signal()]);
  const history = health.revision ? await recent() : [];
  const jobs = s.runtime?.jobs ?? [],
    g = policy(s),
    pending = s.approvals?.filter((a) => a.status === "pending" && a.expires > Date.now()) ?? [];
  const usage = office(s).meetings.flatMap((m) => m.usage ?? []);
  const waiting = escalations(s);
  return (
    <Frame org={org()}>
      <div className="row intro">
        <div>
          <small>
            {backend()} · revision {health.revision}
          </small>
          <h1>Runtime</h1>
        </div>
        <span className="badge">
          {s.runtime?.halted ? "Halted" : health.online ? "Worker online" : "Worker offline"}
        </span>
      </div>
      <div className="grid">
        <div>
          <section>
            <h2>Repository investigations</h2>
            <p>
              Schedule · {s.plan?.schedule ?? "off"} {s.plan?.repos}{" "}
              {s.plan && s.plan.version !== g.version && " · Policy changed, renew approval"}
            </p>
            {s.investigations?.slice(0, 12).map((i) => (
              <article key={i.id}>
                <strong>{i.brief}</strong>
                <p>
                  {i.stage !== "complete" && i.stage !== "cancelled" && i.expires <= Date.now()
                    ? "expired"
                    : i.stage}{" "}
                  · {i.seats.filter((r) => r.report).length}/{i.seats.length} sealed
                </p>
                {i.project && (
                  <details>
                    <summary>
                      {i.project.stage} · {i.project.full ? "Full cabinet" : "Committee"} ·{" "}
                      {i.project.purposes.join(", ") || "Purpose to verify"}
                    </summary>
                    <p>{i.project.success.join(" · ")}</p>
                    {!i.project.visibility.length && <p>GitHub visibility was not requested.</p>}
                    {i.project.visibility.map((v) => (
                      <div key={v.repo}>
                        <strong>{v.repo}</strong> · {v.observed}
                        {"stars" in v ? (
                          <>
                            <p>
                              Stars {v.stars ?? "unknown"} · Forks {v.forks ?? "unknown"} · Topics{" "}
                              {v.topics ?? "unknown"} · Unique visitors{" "}
                              {v.views?.unique ?? "unknown"}
                            </p>
                            {v.opportunities.map((o) => (
                              <p key={o}>{o}</p>
                            ))}
                          </>
                        ) : (
                          <p>{v.status}</p>
                        )}
                      </div>
                    ))}
                    {i.project.previous && (
                      <p>Previous outcome · {i.project.previous.outcome ?? "Awaiting review"}</p>
                    )}
                  </details>
                )}
                {i.sources.map((src) => (
                  <p key={src.name}>
                    {src.name} · <code>{src.commit.slice(0, 12)}</code>
                  </p>
                ))}
                {i.seats.map((r) => (
                  <details key={r.name}>
                    <summary>
                      {r.name} · {r.calls} evidence calls
                    </summary>
                    {i.stage === "complete" &&
                      r.reads.map((ref, index) => (
                        <p key={ref.blob + ref.start + String(index)}>
                          {ref.repo} / {ref.path} · {ref.start}–{ref.end}
                        </p>
                      ))}
                  </details>
                ))}
                <code>{i.id}</code>
              </article>
            ))}
          </section>
          <section>
            <h2>Objectives</h2>
            {!s.objectives?.length && <p>No targets set.</p>}
            {scorecard(s)
              .slice(0, 30)
              .map((g) => (
                <article key={g.id}>
                  <div className="row">
                    <strong>{g.label}</strong>
                    <small>{g.status}</small>
                  </div>
                  <p>
                    {g.current} / {g.target} {g.unit} · {g.percent}% of change
                  </p>
                  <small>
                    {g.owner} · due {g.due}
                  </small>
                  <p>{g.evidence}</p>
                  <code>{g.id}</code>
                </article>
              ))}
          </section>
          <section>
            <h2>Job history</h2>
            <p>
              {jobs.filter((j) => j.state === "queued").length} waiting ·{" "}
              {jobs.filter((j) => j.state === "running").length} active ·{" "}
              {jobs.filter((j) => j.state === "uncertain" && !j.resolution).length} uncertain
            </p>
            {jobs
              .slice(-40)
              .reverse()
              .map((j) => (
                <article key={j.id}>
                  <div className="row">
                    <strong>
                      {j.kind} · {j.mode}
                    </strong>
                    <small>{j.state}</small>
                  </div>
                  <p>{j.topic}</p>
                  <small>
                    Attempt {j.attempt} / {j.maxAttempts} · priority {j.priority}
                  </small>
                  <p>{j.seats.join(", ")}</p>
                  <time>{new Date(j.runAt).toISOString()}</time>
                  <p>{j.error}</p>
                  <p>{j.resolution}</p>
                  <code>{j.id}</code>
                </article>
              ))}
          </section>
          <section>
            <h2>Audit history</h2>
            {history.map((r) => (
              <details key={String(r.revision)}>
                <summary>
                  #{String(r.revision)} · {String(r.stamp)}
                </summary>
                <p>{String(r.actor)}</p>
                <code>{String(r.hash)}</code>
              </details>
            ))}
          </section>
        </div>
        <div>
          <section>
            <h2>Board attention</h2>
            <p>
              {pending.length} pending reviews · {waiting.length} overdue replies shown
            </p>
            {pending.slice(0, 20).map((a) => (
              <article key={a.id}>
                <strong>{a.fields.op}</strong>
                <p>Expires {new Date(a.expires).toISOString()}</p>
                <code>{a.id}</code>
              </article>
            ))}
            {waiting.map((m) => (
              <p key={m.id}>
                {m.from} → {m.to} · due {m.due}
              </p>
            ))}
            {s.approvals
              ?.filter((a) => a.status === "uncertain" && !a.resolution)
              .map((a) => (
                <p key={a.id}>
                  Reconcile {a.fields.op} · {a.id}
                </p>
              ))}
          </section>
          <section>
            <h2>Governance · v{g.version}</h2>
            <p>
              {g.dual ? "Reviewer and director" : "Director"} ·{" "}
              {g.shadow ? "Shadow mode" : "Standard mode"}
            </p>
            <p>
              Up to {g.seats} seats · <Money cents={g.cap} /> per assignment
            </p>
            <p>
              Hosted meetings {g.hosted ? "by review" : "disabled"} · External research{" "}
              {g.externalResearch ? "by review" : "disabled"}
            </p>
            {g.principals.map((p) => (
              <article key={p.id}>
                <strong>
                  {p.name} · {p.role}
                </strong>
                <p>
                  {p.revoked
                    ? "Revoked"
                    : p.expires <= Date.now()
                      ? "Expired"
                      : `Expires ${new Date(p.expires).toISOString()}`}
                </p>
              </article>
            ))}
          </section>
          <section>
            <h2>Meeting usage</h2>
            <p>
              {usage.length} recorded calls ·{" "}
              {usage.filter((u) => u.input === undefined || u.output === undefined).length} missing
              token counts
            </p>
            <p>
              Reported tokens · {usage.reduce((n, u) => n + (u.input ?? 0), 0)} in /{" "}
              {usage.reduce((n, u) => n + (u.output ?? 0), 0)} out
            </p>
            {usage.slice(0, 20).map((u) => (
              <article key={u.id}>
                <strong>
                  {u.seat} · {u.model}
                </strong>
                <p>
                  {u.input ?? "?"} in · {u.output ?? "?"} out · {u.ms} ms
                </p>
              </article>
            ))}
          </section>
        </div>
      </div>
    </Frame>
  );
}
