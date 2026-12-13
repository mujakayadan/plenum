import type { ReactNode } from "react";
import { useId } from "react";
export function Frame({
  market,
  org,
  children,
}: {
  market: boolean;
  org: string;
  children: ReactNode;
}) {
  return (
    <>
      <header>
        <nav>
          <a href="http://127.0.0.1:4310/" className="brand">
            <svg aria-hidden="true" viewBox="0 0 38 38" width="34" height="34">
              {[0, 60, 120].map((a) => (
                <ellipse
                  key={a}
                  cx="19"
                  cy="19"
                  rx="8"
                  ry="17"
                  transform={`rotate(${a} 19 19)`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                />
              ))}
            </svg>
            EVP
          </a>
          <a className={!market ? "active" : ""} href="http://127.0.0.1:4310/">
            Forum
          </a>
          <a className={market ? "active" : ""} href="http://127.0.0.1:4311/">
            Agora
          </a>
          <span className="org">{org} · Local</span>
        </nav>
      </header>
      <main>{children}</main>
    </>
  );
}
export function Input({
  label,
  name,
  kind = "text",
  value,
  limit = 200,
}: {
  label: string;
  name: string;
  kind?: string;
  value?: string;
  limit?: number;
}) {
  const id = useId();
  return (
    <label htmlFor={id}>
      {label}
      {kind === "area" ? (
        <textarea id={id} name={name} maxLength={limit} defaultValue={value} required />
      ) : (
        <input
          id={id}
          required
          name={name}
          type={kind}
          autoComplete={kind === "password" ? "off" : "on"}
          min={kind === "number" ? 0 : undefined}
          max={kind === "number" ? limit : undefined}
          maxLength={limit}
          defaultValue={value}
        />
      )}
    </label>
  );
}
export function Op({ name, children }: { name: string; children: ReactNode }) {
  return (
    <button type="submit" name="op" value={name}>
      {children}
    </button>
  );
}
export function Money({ cents }: { cents: number }) {
  return <>{Number.isFinite(cents) ? `$${(cents / 100).toFixed(2)}` : "No accepted work"}</>;
}
