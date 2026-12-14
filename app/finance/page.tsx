import { report } from "@/lib/finance";
import { org, read } from "@/lib/ledger";
import { Frame, Money } from "../ui";
import "./finance.css";
export const dynamic = "force-dynamic";
export default async function Finance() {
  const s = await read(),
    r = report(s),
    t = r.total;
  const metrics = [
    ["Recorded spend", t.actual],
    ["Reserved", t.reserved],
    ["Awaiting approval", t.pending],
    ["Month-end forecast", t.forecast],
  ] as const;
  return (
    <Frame org={org()}>
      <h1>Finance</h1>
      <p>{r.current} · USD</p>{" "}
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
      <section>
        <h2>Commitments</h2>
        {[...r.pending, ...r.reservations].map((q) => (
          <article key={q.id}>
            {q.terms.recipient} · {q.status} · <Money cents={q.terms.cents} />
          </article>
        ))}
      </section>
      <section>
        <h2>Expenses</h2>
        {r.actuals.map((e) => (
          <article key={e.reference}>
            {e.owner} · {e.agent} · <Money cents={e.cents} /> · {e.reference}
          </article>
        ))}
      </section>
    </Frame>
  );
}
