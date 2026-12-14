import { report } from "@/lib/finance";
import { org, read } from "@/lib/ledger";
import { Money } from "./ui";
export async function Portfolio() {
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
