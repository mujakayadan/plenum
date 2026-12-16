"use client";
import { useState } from "react";
import type { taskList } from "@/lib/tasks";

export default function ActionList({ items }: { items: ReturnType<typeof taskList> }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [executor, setExecutor] = useState("local");
  const [owner, setOwner] = useState("");
  const [state, setState] = useState("proposed");
  const choices = items
    .filter((t) => t.state === "proposed" && selected.includes(t.id))
    .map((t) => t.id);
  const visible = items.filter(
    (t) => (!owner || owner === t.owner) && (!state || state === t.state),
  );
  const command = `pnpm run evp review op=swarm executor=${executor} tasks=${choices.join(",")}`;
  return (
    <section id="tasks">
      <div className="row">
        <h2>Executive tasks</h2>
        <small>{choices.length} selected · Up to 30</small>
      </div>
      <div className="row">
        <label>
          Department
          <select
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              setSelected([]);
            }}
          >
            <option value="">All departments</option>
            {[...new Set(items.map((t) => t.owner))].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setSelected([]);
            }}
          >
            <option value="">All statuses</option>
            {[...new Set(["proposed", ...items.map((t) => t.state)])].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Draft executor
          <select value={executor} onChange={(e) => setExecutor(e.target.value)}>
            <option value="local">Local model</option>
            <option value="codex">Codex CLI · hosted</option>
          </select>
        </label>
      </div>
      {choices.length > 0 && (
        <article aria-live="polite">
          <strong>Request director review</strong>
          <p>
            Run this command in Plenum, inspect the resulting review and confirm separately.
            Approved agents prepare internal drafts only.{" "}
            {executor === "codex"
              ? "Selected evidence goes to Codex and may incur usage."
              : "Requires configured local inference."}
          </p>
          <code style={{ overflowWrap: "anywhere" }}>{command}</code>
        </article>
      )}
      {!visible.length && <p>No matching tasks.</p>}
      {visible.map((t) => (
        <article key={t.id}>
          <div className="row">
            <small>
              P{t.priority} · {t.owner} · {t.deadline ?? `Within ${t.days} days of approval`}
            </small>
            <small>{t.state}</small>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            {t.state === "proposed" && (
              <input
                style={{ width: "auto" }}
                aria-label={t.deliverable}
                type="checkbox"
                checked={choices.includes(t.id)}
                disabled={!choices.includes(t.id) && choices.length >= 30}
                onChange={(e) =>
                  setSelected(
                    e.target.checked ? [...choices, t.id] : choices.filter((id) => id !== t.id),
                  )
                }
              />
            )}
            <strong>{t.deliverable}</strong>
          </div>
          <p>{t.criteria}</p>
          <details>
            <summary>Evidence · {t.origin}</summary>
            <p>{t.context}</p>
            <small>
              Source {t.source} · Task {t.id}
            </small>
          </details>
          {t.assignment && <a href={`#assignment-${t.assignment}`}>View assignment and output</a>}
        </article>
      ))}
    </section>
  );
}
