"use client";
import { useState } from "react";
import { Money } from "../ui";

function Scenario({ name }: { name: string }) {
  const [inputs, setInputs] = useState(["", "", "", ""]);
  const [fixed = 0, price = 0, variable = 0, units = 0] = inputs.map((v, i) =>
    i === 3 ? Number(v) : Math.round(Number(v) * 100),
  );
  const margin = price - variable,
    net = margin * units - fixed;
  const valid = inputs.every((v, i) => (i === 3 ? /^\d{1,6}$/ : /^\d{1,7}(\.\d{1,2})?$/).test(v));
  return (
    <article>
      <strong>{name}</strong>
      {["Fixed cost", "Price per unit", "Cost per unit", "Expected units"].map((label, i) => (
        <label key={label}>
          {label}
          <input
            type="number"
            min="0"
            step={i === 3 ? 1 : 0.01}
            value={inputs[i]}
            onChange={(e) => setInputs(inputs.map((v, j) => (i === j ? e.target.value : v)))}
          />
        </label>
      ))}
      {valid ? (
        <p aria-live="polite">
          Projected net · <Money cents={net} />
          <br />
          Break-even · {margin > 0 ? Math.ceil(fixed / margin) : fixed === 0 ? 0 : "Unreachable"}{" "}
          units
        </p>
      ) : (
        <p>Enter all four assumptions to compare.</p>
      )}
    </article>
  );
}
export default function Scenarios() {
  return (
    <section>
      <h2>What if?</h2>
      <details>
        <summary>Compare two launch plans</summary>
        <p>
          USD estimates for one period. These inputs stay in this page and never update budgets.
        </p>
        <div className="grid">
          <Scenario name="Baseline" />
          <Scenario name="Alternative" />
        </div>
      </details>
    </section>
  );
}
