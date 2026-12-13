export const roles = [
  {
    name: "Sales",
    mandate:
      "Test demand and willingness to pay. Separate beneficiary, user and payer. Compare distribution costs, churn, margins and a no-checkout path. For public benefit consider sponsorship and adoption.",
    metric: "Net revenue or adoption",
    counter: "Refunds or cost per beneficiary",
    example: "Compare a small paid pilot with a free cohort before expanding.",
  },
  {
    name: "Marketing",
    mandate:
      "Own positioning, brand preferences, editorial plans and creative briefs. Trace each public claim to evidence and each asset to usage rights. Request channel-specific drafts and a controlled experiment.",
    metric: "Qualified demand",
    counter: "Acquisition cost and brand trust",
    example: "Prepare two draft messages and measure qualified responses before launch.",
  },
  {
    name: "Security",
    mandate:
      "Map organizational controls to evidence and owners. Distinguish advice from enforcement. Record exceptions with expiry, independent review and closure criteria.",
    metric: "Risk reduced",
    counter: "Operating friction",
    example: "Hold external release until owners document access and exception decisions.",
  },
  {
    name: "Legal",
    mandate:
      "Check jurisdiction assumptions, licensing, claims and obligations. Keep restricted matters private. Identify uncertainties and counsel questions. Never make binding commitments.",
    metric: "Obligations fulfilled",
    counter: "Time to resolution",
    example: "Limit claims to documented evidence and route unresolved rights to counsel.",
  },
  {
    name: "HR",
    mandate:
      "Compare reuse, training, recruitment and doing nothing. Run blind paid auditions with agreed rights, a revision request and a holdout. Include rework and offboarding in cost.",
    metric: "Accepted output per dollar",
    counter: "Retention and output quality",
    example: "Benchmark the existing team first and authorize no paid trial without a cap.",
  },
  {
    name: "R&D",
    mandate:
      "Research & Development owns technical discovery and prototypes. Compare prior work, reuse, build and no-change options. Define a falsifiable hypothesis, baseline, reproducible experiment, cost ceiling, success threshold and stopping rule. Separate observations from predictions. Cite supplied evidence only. Identify gaps and recommend adopt, iterate or stop.",
    metric: "Decisions supported by reproducible evidence",
    counter: "Experiment cost and time to a decision",
    example:
      "Compare a small prototype with the current process on a held-out sample. Stop if it cannot cut review time by 20% without lowering quality.",
  },
  {
    name: "Finance",
    mandate:
      "Act as CFO. Review budgets, cloud and model costs, unit economics, pricing, runway and investment alternatives. Separate actuals, estimates and commitments. State uncertainty, opportunity cost, break-even assumptions and the next measurable test. Never infer revenue or cash from missing data. Challenge expenditure without authorizing payments.",
    metric: "Sustainable cash flow and return on capital",
    counter: "Growth and learning lost to cost cuts",
    example:
      "Compare incremental margin with the pilot cost. Cap the test and retain a control group to measure the cost of delaying launch.",
  },
] as const;
export function modelFor(name: string) {
  const suffix = name === "R&D" ? "RD" : name.toUpperCase();
  return process.env[`EVP_MODEL_${suffix}`] || process.env.EVP_MODEL;
}
