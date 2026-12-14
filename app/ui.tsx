import Link from "next/link";
import type { ReactNode } from "react";
import Refresh from "./refresh";
export function Frame({ org, children }: { org: string; children: ReactNode }) {
  return (
    <>
      <Refresh />
      <header>
        <nav>
          <Link className="brand" href="/">
            Plenum
          </Link>
          <Link href="/">Observatory</Link>
          <Link href="/operations">Workforce</Link>
          <Link href="/finance">Finance</Link>
          <Link href="/runtime">Runtime</Link>
          <span className="org">{org} · Read only</span>
        </nav>
      </header>
      <main>{children}</main>
    </>
  );
}
export function Money({ cents }: { cents: number }) {
  return <>{Number.isFinite(cents) ? `$${(cents / 100).toFixed(2)}` : "No accepted work"}</>;
}
