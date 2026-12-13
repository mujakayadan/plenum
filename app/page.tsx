import { org, type RequestRecord, read } from "@/lib/ledger";
import { type Meeting, office } from "@/lib/meet";
import { chairFor, ready } from "@/lib/operations";
import { roster } from "@/lib/roles";
import Refresh from "./refresh";
import RoundForm from "./round-form";
import { Frame, Input, Money, Op } from "./ui";
export const dynamic = "force-dynamic";
const endpoint = "/api/office";
function Key() {
  return <Input name="key" label="Director key" kind="password" />;
}
function MapView({
  meeting,
  roles,
  chair,
}: {
  meeting: Meeting | undefined;
  roles: ReturnType<typeof roster>;
  chair: string;
}) {
  const rows = Math.ceil(roles.length / 2),
    height = rows * 82 + 18,
    center = height / 2;
  const state =
    meeting?.status === "collecting"
      ? "Assessing"
      : meeting?.status === "complete"
        ? meeting.mode === "simulation"
          ? "Illustration"
          : "Submitted"
        : "Standby";
  return (
    <div className="map">
      <svg
        viewBox={`0 0 630 ${height}`}
        role="img"
        aria-label={`Plenum executive seats · ${state}`}
      >
        <title>Departments report to the chair</title>
        {roles.map((r, i) => {
          const x = i % 2 ? 508 : 122,
            y = 50 + Math.floor(i / 2) * 82;
          return (
            <g key={r.name}>
              <path
                d={`M315 ${center} L${x} ${y}`}
                stroke="#93ad9c"
                strokeWidth="1.7"
                strokeDasharray={meeting?.status === "collecting" ? "5 4" : undefined}
              />
              <rect
                x={x - 102}
                y={y - 32}
                width="204"
                height="64"
                rx="13"
                fill="white"
                stroke="#c3d4c7"
              />
              <circle cx={x - 81} cy={y} r="13" fill="#dfefdc" />
              <text x={x - 81} y={y + 5} textAnchor="middle" fill="#265644">
                {r.name[0]}
              </text>
              <text x={x - 56} y={y - 2} fill="#173c32">
                {r.name}
              </text>
              <text className="sub" x={x - 56} y={y + 16} fill="#5c706b">
                {meeting && !meeting.seats.includes(r.name)
                  ? "Standby"
                  : meeting?.status === "collecting" && meeting.sealed.includes(r.name)
                    ? "Sealed"
                    : state}
              </text>
            </g>
          );
        })}
        <rect x="242" y={center - 31} width="146" height="62" rx="31" fill="#123d35" />
        <text x="315" y={center - 4} fill="#fff" textAnchor="middle">
          Chair
        </text>
        <text className="sub" x="315" y={center + 14} fill="#d9f4af" textAnchor="middle">
          {chair}
        </text>
      </svg>
    </div>
  );
}
function Minutes({ m }: { m: Meeting }) {
  return (
    <article>
      <div className="row">
        <strong>
          {m.mode} · {m.status}
        </strong>
        <time>{new Date(m.started).toISOString().slice(0, 16).replace("T", " ")} UTC</time>
      </div>
      <p>{m.brief}</p>
      <p className="muted">
        Chair · {m.chair ?? "Neutral"}
        {m.hostedConsentAt && " · Codex authorized for this round"}
      </p>
      <p>{m.summary}</p>
      {m.status === "failed" && (
        <p className="error">
          Round failed. Check the selected provider and model configuration. No decision issued.
        </p>
      )}
      {m.status === "collecting" && (
        <form method="post" action={endpoint}>
          <input type="hidden" name="id" value={m.id} />
          <Key />
          <Op name="pause">Pause round</Op>
        </form>
      )}
      {m.positions.map((p) => (
        <details key={p.name}>
          <summary>
            {p.name} · {p.model}
          </summary>
          <p>{p.text}</p>
        </details>
      ))}
      {m.review && <p>Challenge · {m.review}</p>}
      {m.outcome ? (
        <p>Observed · {m.outcome}</p>
      ) : (
        m.status === "complete" &&
        m.mode !== "simulation" && (
          <details>
            <summary>Record an outcome</summary>
            <form action={endpoint} method="post">
              <input type="hidden" name="id" value={m.id} />
              <Input
                name="result"
                kind="area"
                limit={1600}
                label="Prediction versus actual result and evidence"
              />
              <Key />
              <Op name="outcome">Save observation</Op>
            </form>
          </details>
        )
      )}
    </article>
  );
}
function Decision({ q, blocked }: { q: RequestRecord; blocked: boolean }) {
  const t = q.terms,
    expired = Date.now() >= t.expires && ["pending", "approved"].includes(q.status);
  return (
    <article>
      <div className="row">
        <h3>
          {t.action} · {t.recipient}
        </h3>
        <span className="badge warn">{expired ? "Expired" : q.status}</span>
      </div>
      <p>{t.artifact}</p>
      {q.review && (
        <p>
          {q.review.accepted ? "Accepted" : "Returned"} · {q.review.note}
        </p>
      )}
      {t.deadline && <p>Due · {t.deadline}</p>}
      {t.criteria && <p>Acceptance · {t.criteria}</p>}
      {t.dependsOn && (
        <p className="muted">
          Prerequisite · {t.dependsOn} · {blocked ? "Awaiting acceptance" : "Accepted"}
        </p>
      )}
      {q.draft && (
        <details open>
          <summary>Internal draft · {q.draft.state}</summary>
          <p>{q.draft.text}</p>
        </details>
      )}
      <p className="muted">
        {t.department && `${t.department} · `}
        {t.provider} · <Money cents={t.cents} /> estimate · Local only
      </p>
      <details>
        <summary>Terms & receipt</summary>
        <p>
          Organization · {t.organization}
          <br />
          Grant expires · {new Date(t.expires).toISOString()}
        </p>
        <code>{q.digest}</code>
        <p>{q.receipt}</p>
      </details>
      {!expired && !["terminated", "rejected", "revoked"].includes(q.status) && (
        <form method="post" action={endpoint}>
          <input type="hidden" name="id" value={q.id} />
          <input type="hidden" name="digest" value={q.digest} />
          <Key />
          <div className="actions">
            {q.status === "pending" && (
              <>
                {!blocked && <Op name="approve">Approve once</Op>}
                <Op name="reject">Reject</Op>
              </>
            )}
            {q.status === "approved" && (
              <>
                {!blocked && <Op name="execute">Activate locally</Op>}
                <Op name="revoke">Revoke</Op>
              </>
            )}
            {q.status === "executed" && <Op name="suspend">Suspend</Op>}
            {["executed", "suspended"].includes(q.status) && <Op name="terminate">Terminate</Op>}
          </div>
        </form>
      )}
    </article>
  );
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const s = await read(),
    roles = roster(s),
    c = office(s),
    latest = c.meetings[0];
  const pending = s.requests.filter(
    (q) => q.status === "pending" && q.terms.expires > Date.now(),
  ).length;
  return (
    <Frame market={false} org={org()}>
      <Refresh />
      <div className="row intro">
        <div>
          <small>Plenum &nbsp; / &nbsp; Director workspace</small>
          <h1>Executive forum</h1>
        </div>
        <div className="actions">
          <a className="button secondary" href="http://127.0.0.1:4310/operations">
            Operations
          </a>
          <a className="button secondary" href="http://127.0.0.1:4310/finance">
            Finance
          </a>
          <a className="button secondary" href="#research">
            R&amp;D
          </a>
          <a className="button secondary" href="#decisions">
            Decisions · {pending}
          </a>
          <a className="button" href="#meeting">
            + Convene
          </a>
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error === "budget"
            ? "Budget check failed. Review organization and department limits in Finance."
            : error === "research"
              ? "No R&D proposal created. Check the director key, public query, Tickit read hub and index availability. Try a broader query if no papers matched."
              : "Request declined. Check the director key, current state and local model settings."}
        </p>
      )}
      <div className="grid">
        <div>
          <section>
            <div className="row">
              <h2>Executive cabinet</h2>
              <span className="badge">{latest?.status ?? "Ready to convene"}</span>
            </div>
            <MapView roles={roles} chair={chairFor(s)} meeting={latest} />
            <div className="stats">
              <div>
                <small>Departments</small>
                <b>{String(roles.length).padStart(2, "0")}</b>
              </div>
              <div>
                <small>Meetings</small>
                <b>{c.meetings.length}</b>
              </div>
              <div>
                <small>Active work</small>
                <b>{s.requests.filter((q) => q.status === "executed").length}</b>
              </div>
            </div>
          </section>
          <section>
            <h2>Meeting records</h2>
            {!latest && (
              <p className="muted">Convene a round to compare recommendations and dissent.</p>
            )}
            {c.meetings.slice(0, 10).map((m) => (
              <Minutes key={m.id} m={m} />
            ))}
          </section>
          <section>
            <h2>Department charters</h2>
            {roles.map((r) => (
              <details key={r.name}>
                <summary>EVP {r.name}</summary>
                {"title" in r && <strong>{r.title}</strong>}
                <p>{r.mandate}</p>
                {"workflow" in r && <p>{r.workflow}</p>}
                <p className="muted">
                  {r.metric} · Countermetric — {r.counter}
                </p>
              </details>
            ))}
          </section>
          <section>
            <h2>Activity timeline</h2>
            <div className="history">
              {s.events.length === 0 && (
                <p className="muted">Actions and decisions will appear here.</p>
              )}
              {s.events.slice(0, 60).map((e) => (
                <article key={e.at + e.summary}>
                  <time>{e.at}</time>
                  <p>{e.summary}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
        <div>
          <section id="meeting">
            <h2>Convene the cabinet</h2>
            <RoundForm>
              <input name="selectSeats" type="hidden" value="yes" />
              <details>
                <summary>Departments · choose at least two</summary>
                {roles.map((r) => (
                  <label key={r.name} className="seat">
                    <input type="checkbox" name="seat" value={r.name} defaultChecked />
                    {r.name}
                  </label>
                ))}
              </details>
              <Input
                label="Decision brief"
                name="brief"
                kind="area"
                limit={1800}
                value="Should we run a limited pilot before launching?"
              />
              <label>
                Deliberation
                <select
                  name="mode"
                  defaultValue={process.env.EVP_MODEL ? "independent" : "simulation"}
                >
                  <option value="simulation">Simulation · scripted example</option>
                  <option value="independent">Independent · isolated contexts</option>
                  <option value="adversarial">Adversarial · add challenge</option>
                </select>
              </label>
              <details>
                <summary>Model provider · local by default</summary>
                <label>
                  Provider
                  <select name="hosted">
                    <option value="local">Local model</option>
                    <option value="codex">Codex CLI · hosted</option>
                  </select>
                </label>
                <label className="seat">
                  <input type="checkbox" name="consent" value="yes" />I authorize sending this
                  round’s brief, organization preferences, applicable financial totals, department
                  context and responses to Codex. Usage may count against my plan.
                </label>
              </details>
              <label>
                Director key for model runs
                <input type="password" name="key" autoComplete="off" />
              </label>
            </RoundForm>
            <p className="muted">
              Simulations illustrate the process. Independent rounds use separate contexts and
              reveal positions together.
            </p>
          </section>
          <section id="research">
            <h2>Research &amp; Development</h2>
            <p className="muted">
              Search OpenAlex, arXiv and Semantic Scholar through Tickit. Only the public query goes
              to the indexes. Review the sources in Director decisions before activating a draft.
            </p>
            <form action={endpoint} method="post">
              <Input label="Public literature query" name="query" limit={300} />
              <Input label="Private experiment brief" name="draft" kind="area" limit={1800} />
              <Key />
              <Op name="research">Search &amp; propose R&amp;D assignment</Op>
            </form>
          </section>
          <section id="decisions">
            <h2>Director decisions</h2>
            {!s.requests.length && (
              <p className="muted">
                No requests yet. Submit a local assignment or shortlist a specialist in Agora.
              </p>
            )}
            {s.requests.map((q) => (
              <Decision key={q.id} q={q} blocked={!ready(s, q)} />
            ))}
            <details>
              <summary>+ Propose assignment</summary>
              <form method="post" action={endpoint}>
                <label>
                  Owner
                  <select name="owner">
                    {roles.map((r) => (
                      <option key={r.name}>{r.name}</option>
                    ))}
                  </select>
                </label>
                <Input
                  label="Deliverable, scope and deadline"
                  name="draft"
                  limit={1800}
                  kind="area"
                />
                <label>
                  Due date (optional)
                  <input name="deadline" type="date" />
                </label>
                <label>
                  Acceptance criteria
                  <input name="criteria" maxLength={500} />
                </label>
                <label>
                  Prerequisite
                  <select name="dependsOn">
                    <option value="">None</option>
                    {s.requests
                      .filter(
                        (q) =>
                          q.terms.action === "assign" &&
                          ["pending", "approved", "executed"].includes(q.status) &&
                          q.review?.accepted !== false,
                      )
                      .map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.terms.recipient} · {q.terms.artifact.slice(0, 50)}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Estimated cost in USD
                  <input
                    type="number"
                    name="amount"
                    defaultValue="0"
                    min="0"
                    max="999999999.99"
                    step="0.01"
                    required
                  />
                </label>
                <Op name="propose">Request decision</Op>
              </form>
            </details>
          </section>
          <section>
            <h2>Operating preferences</h2>
            <p className="muted">
              Scheduled reviews use the separate worker at 09:00 UTC when work changes.
            </p>
            <form method="post" action={endpoint}>
              <label>
                Review cadence
                <select name="schedule" defaultValue={c.schedule}>
                  <option value="off">Paused</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Mondays</option>
                </select>
              </label>
              <label>
                Organization guidance
                <textarea maxLength={1500} name="preferences" defaultValue={c.preferences} />
              </label>
              <Key />
              <Op name="settings">Save settings</Op>
            </form>
          </section>
        </div>
      </div>
      <footer>
        EVP · Executive Virtual Personas / Forum · Refreshes every 5 seconds while idle
      </footer>
    </Frame>
  );
}
