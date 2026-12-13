import Link from "next/link";
import { organization, ownerOf, owners, report } from "@/lib/finance";
import { org, type RequestRecord, read } from "@/lib/ledger";
import Refresh from "../refresh";
import { Frame, Input, Money, Op } from "../ui";
import "./finance.css";

export const dynamic = "force-dynamic";
function Form({ action, children }: { action: string; children: React.ReactNode }) {
  return (
    <form method="post" action="/api/office">
      <input type="hidden" name="operation" value={action} />
      {children}
      <Input label="Director key" name="key" kind="password" />
      <Op name="finance">
        {action === "limit"
          ? "Save monthly cap"
          : action === "void"
            ? "Void expense"
            : "Record actual cost"}
      </Op>
    </form>
  );
}
function Amount() {
  return (
    <label>
      Amount in USD
      <input type="number" name="amount" step="0.01" min="0" max="999999999.99" required />
    </label>
  );
}
function Owner({ all = false }: { all?: boolean }) {
  return (
    <label>
      Budget owner
      <select name="owner">
        {owners
          .filter((o) => all || o !== organization)
          .map((o) => (
            <option key={o}>{o}</option>
          ))}
      </select>
    </label>
  );
}
function Commitment({ q }: { q: RequestRecord }) {
  return (
    <article>
      <div className="row">
        <strong>{q.terms.recipient}</strong>
        <Money cents={q.terms.cents} />
      </div>
      <p className="muted">
        {ownerOf(q)} · {q.status} · {q.terms.provider}
      </p>
      {q.receipt && (
        <details>
          <summary>Reconcile with actual cost</summary>
          <Form action="expense">
            <input type="hidden" name="request" value={q.id} />
            <Amount />
            <Input label="Unique expense reference" name="reference" limit={100} />
          </Form>
        </details>
      )}
    </article>
  );
}
export default async function Finance({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await read(),
    r = report(s),
    t = r.total;
  const agents = new Map<string, number>();
  for (const e of r.actuals) agents.set(e.agent, (agents.get(e.agent) ?? 0) + e.cents);
  const metrics = [
    ["Recorded spend", t.actual],
    ["Reserved", t.reserved],
    ["Awaiting approval", t.pending],
    ["Month-end forecast", t.forecast],
  ] as const;
  return (
    <Frame market={false} org={org()}>
      <Refresh />
      <div className="row intro">
        <div>
          <small>EVP Finance · {r.current} UTC · USD</small>
          <h1>Budget overview</h1>
        </div>
        <Link className="button" href="/#decisions">
          Review decisions →
        </Link>
      </div>
      {(await searchParams).error && (
        <p role="alert" className="error">
          Entry declined. Check the director key, amount and unique reference.
        </p>
      )}
      <section className="finance-totals">
        {metrics.map(([label, n]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>
              <Money cents={n} />
            </strong>
          </div>
        ))}
      </section>
      <section>
        <div className="row">
          <h2>Department budgets</h2>
          <span className="badge">Monthly · recurring</span>
        </div>
        <div className="budget-table">
          <table>
            <thead>
              <tr>
                {["Owner", "Cap", "Actual", "Reserved", "Pending", "Available", "Forecast"].map(
                  (label) => (
                    <th key={label}>{label}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row) => (
                <tr key={row.owner}>
                  <th scope="row">
                    {row.owner}
                    {row.limit !== undefined && row.limit > 0 && (
                      <progress
                        aria-label={`${row.owner} utilization`}
                        max={row.limit}
                        value={Math.min(row.used, row.limit)}
                      />
                    )}
                  </th>
                  <td>{row.limit === undefined ? "Unset" : <Money cents={row.limit} />}</td>
                  <td>
                    <Money cents={row.actual} />
                  </td>
                  <td>
                    <Money cents={row.reserved} />
                  </td>
                  <td>
                    <Money cents={row.pending} />
                  </td>
                  <td className={(row.available ?? 0) < 0 ? "over" : ""}>
                    {row.available === undefined ? "—" : <Money cents={row.available} />}
                  </td>
                  <td className={row.limit !== undefined && row.forecast > row.limit ? "over" : ""}>
                    <Money cents={row.forecast} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          Available funds exclude recorded expenses and reservations. Pending requests are shown
          separately. Forecast projects average daily spending across the month and adds open
          reservations once. Early estimates can fluctuate.
        </p>
      </section>
      <div className="grid">
        <div>
          <section>
            <h2>Commitments</h2>
            {!r.pending.length && !r.reservations.length && (
              <p className="muted">No outstanding estimates. Proposals from Agora appear here.</p>
            )}
            {[...r.pending, ...r.reservations].map((q) => (
              <Commitment key={q.id} q={q} />
            ))}
          </section>
          <section>
            <h2>Costs by agent or service</h2>
            {!agents.size && <p className="muted">No actual costs recorded this month.</p>}
            {[...agents]
              .sort((a, b) => b[1] - a[1])
              .map(([agent, cents]) => (
                <article className="row" key={agent}>
                  <b>{agent}</b>
                  <Money cents={cents} />
                </article>
              ))}
          </section>
          <section>
            <h2>Expense journal</h2>
            {r.actuals.map((e) => (
              <article key={e.reference}>
                <div className="row">
                  <b>
                    {e.reference} · {e.agent}
                  </b>
                  <Money cents={e.cents} />
                </div>
                <p className="muted">
                  {e.at.slice(0, 10)} · {e.owner}
                </p>
                <details>
                  <summary>Correct entry</summary>
                  <p>
                    Void this entry, then record the correction with a new reference. Voiding a
                    settlement restores any active reservation.
                  </p>
                  <Form action="void">
                    <input type="hidden" name="reference" value={e.reference} />
                  </Form>
                </details>
              </article>
            ))}
            {!r.actuals.length && <p className="muted">No journal entries for {r.current}.</p>}
          </section>
        </div>
        <div>
          <section>
            <h2>Set a monthly cap</h2>
            <p className="muted">
              Positive estimates require both organization and department limits. Zero blocks new
              commitments. Limits do not authorize payments.
            </p>
            <Form action="limit">
              <Owner all />
              <Amount />
            </Form>
          </section>
          <section>
            <h2>Record an expense</h2>
            <p className="muted">
              Enter actual costs manually. For an active appointment, reconcile it under Commitments
              to avoid counting it twice.
            </p>
            <Form action="expense">
              <Owner />
              <Input label="Agent or service" name="agent" limit={120} />
              <Amount />
              <Input label="Unique expense reference" name="reference" limit={100} />
            </Form>
          </section>
        </div>
      </div>
    </Frame>
  );
}
