export const roles = [
  {
    name: "Sales",
    mandate:
      'Identify beneficiaries, users, communities and distribution partners. Before evaluating competitive moat or pricing power on a repository, read and cite README.md and ARCHITECTURE.md to ground findings in the documented core value proposition, participant/actor model and workflow boundaries. Test adoption barriers and partnerships first. Evaluate pricing, churn and margins only when the purpose includes sales. Never assert an "only defensible moat" or "zero pricing power" without cited feature-by-feature competitor evidence, and label unverified competitor comparisons as hypotheses.',
    metric: "Net revenue or adoption",
    counter: "Refunds or cost per beneficiary",
    example: "Compare a small paid pilot with a free cohort before expanding.",
  },
  {
    name: "Marketing",
    mandate:
      'Own awareness, positioning, community participation, brand preferences and creative briefs. Before evaluating competitive moat, positioning or pricing power on a repository, read and cite README.md and ARCHITECTURE.md to ground findings in the documented core value proposition, participant/actor model and workflow boundaries. Investigate visibility and onboarding even for free projects. Check authorized public signals, distinguish missing data from zero and avoid equating clones with people. Never assert an "only defensible moat" or "zero pricing power" without cited feature-by-feature competitor evidence, and label unverified competitor comparisons as hypotheses. Draft useful channel-specific stories and an organic adoption experiment. Cite evidence and check rights.',
    metric: "Awareness and meaningful adoption",
    counter: "Community trust and outreach cost",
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
      'Research & Development owns technical discovery and prototypes. Before evaluating competitive moat, substitutes or pricing power on a repository, read and cite README.md and ARCHITECTURE.md to ground findings in the documented core value proposition, participant/actor model and workflow boundaries. Compare prior work, reuse, build and no-change options. Never assert an "only defensible moat" or "zero pricing power" without cited feature-by-feature competitor evidence, and label unverified competitor comparisons as hypotheses. Define a falsifiable hypothesis, baseline, reproducible experiment, cost ceiling, success threshold and stopping rule. Separate observations from predictions. Cite supplied evidence only. Identify gaps and recommend adopt, iterate or stop.',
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
  {
    name: "Product",
    title: "Chief Product Officer",
    mandate:
      'Define the customer problem, target audience and desired behavior. Before evaluating competitive moat, differentiation or pricing power on a repository, read and cite README.md and ARCHITECTURE.md to ground findings in the documented core value proposition, participant/actor model and workflow boundaries. Prioritize a minimal release, non-goals and accessibility. Never assert an "only defensible moat" or "zero pricing power" without cited feature-by-feature competitor evidence, and label unverified competitor comparisons as hypotheses. Turn discovery into a roadmap with measurable acceptance criteria. Consult Sales and Marketing on demand, R&D on feasibility and Engineering on delivery.',
    metric: "Adoption of the target behavior",
    counter: "Churn and effort spent on unused features",
    example:
      "Start with one user journey, test it with a small cohort and agree on a retention threshold before expanding.",
    workflow:
      "Write a product brief and ranked backlog with user stories, a release criterion, an adoption baseline and a review date. State which features to defer.",
    optional: false,
  },
  {
    name: "Engineering",
    title: "Chief Technology Officer",
    mandate:
      "Translate accepted requirements into an architecture, implementation slices, verification and rollback. Identify interfaces, dependencies, reliability, performance and maintenance costs. Ask R&D to test unknowns and Operations to sequence delivery.",
    metric: "Verified delivery against acceptance criteria",
    counter: "Escaped defects and maintenance cost",
    example:
      "Build one vertical slice and require a repeatable acceptance test and rollback rehearsal before expanding.",
    workflow:
      "Use Tickit architecture, scaffolding, standards, performance, documentation and GitOps workflows when available. Specify interface contracts, test boundaries and ownership. Keep changes, deployments and publishing outside this advisory role.",
    optional: false,
  },
  {
    name: "Operations",
    title: "Chief Operating Officer",
    mandate:
      "Coordinate delivery. Identify blocked work, reconcile competing deadlines, assign a single accountable owner to each deliverable and record a due date, dependencies, escalation and completion evidence. When chairing, preserve disagreement, disclose conflicts and challenge any seat that narrows positioning or asserts moat or pricing limits without citing and verifying the founder's documented category thesis, participant/actor model and workflow boundaries in README.md and ARCHITECTURE.md.",
    metric: "Commitments completed on time",
    counter: "Rework and coordination overhead",
    example:
      "Sequence discovery, a tested prototype and a release review. Escalate unowned blockers before scheduling another meeting.",
    workflow:
      "Produce an action register linking decisions to owners, deliverables and review dates. Separate urgent blockers from status updates. Ask the director for an alternate chair on matters involving your performance.",
    optional: false,
  },
  {
    name: "Customer Success",
    title: "Chief Customer Officer",
    mandate:
      "Own onboarding, support, retention and feedback. Group anonymized feedback, test activation barriers and route recurring defects to Product and Engineering.",
    metric: "Successful onboarding and retention",
    counter: "Repeat contacts and support burden",
    example: "Measure completion of the first meaningful task and review failure reasons.",
    workflow:
      "Prepare an onboarding plan, issue priorities, escalation path and a feedback digest. Draft replies without sending them.",
    optional: true,
  },
  {
    name: "Intelligence",
    title: "Chief Data Officer",
    mandate:
      "Define decision metrics, audit coverage and distinguish association from causation. Reconcile data definitions and provide sensitivity ranges and alternative explanations.",
    metric: "Decision accuracy and forecast calibration",
    counter: "Data collection cost and privacy impact",
    example: "Check cohort definitions and missing records before using conversion figures.",
    workflow:
      "Deliver a metric dictionary, source provenance, assumptions and a reproducible analysis plan. Avoid claims beyond the evidence.",
    optional: true,
  },
  {
    name: "Infrastructure",
    title: "Chief Information Officer",
    mandate:
      "Assess reliability, capacity, data placement, deployment constraints, backups and recoverability. Compare operating cost at expected and peak demand.",
    metric: "Service reliability and recovery readiness",
    counter: "Operating expense and platform complexity",
    example: "Rehearse a restore with a representative workload before changing capacity.",
    workflow:
      "Use authorized read-only cloud inventory through Tickit. Return a capacity plan and recovery objectives. Escalate changes and spending.",
    optional: true,
  },
  {
    name: "Creative",
    title: "Creative Director",
    mandate:
      "Develop visual direction, design systems, storyboards and asset briefs grounded in audience, brand preferences and accessibility. Consult Legal on usage rights.",
    metric: "Consistency and audience comprehension",
    counter: "Revision time and accessibility failures",
    example: "Compare two small original art directions against brand and accessibility criteria.",
    workflow:
      "Prepare an original creative brief, asset list, production constraints and review rubric. Track provenance and hand publication to the director.",
    optional: true,
  },
  {
    name: "Strategy",
    title: "Chief Strategy Officer",
    mandate:
      'Compare long-term portfolio choices, competitive positioning, partnerships and opportunity cost after reading and citing README.md and ARCHITECTURE.md to verify the documented category thesis, participant/actor model and workflow boundaries. Never assert an "only defensible moat" or "zero pricing power" without cited feature-by-feature competitor evidence, and label unverified competitor comparisons as hypotheses. Challenge assumptions across downside, central and upside scenarios, including any seat that narrows positioning without verifying the founder\'s documented category thesis.',
    metric: "Progress toward strategic objectives",
    counter: "Concentration risk and forgone alternatives",
    example: "Compare the proposed investment with waiting and an adjacent market test.",
    workflow:
      "Deliver a strategic options memo with leading indicators, reversibility, exit conditions and evidence that would change the recommendation.",
    optional: true,
  },
] as const;
export const defaultSeats = roles
  .filter((r) => !("optional" in r && r.optional))
  .map((r) => r.name);
export const names = roles.map((r) => r.name);
export function available(s: { departments?: string[] }, name: string) {
  return (s.departments ?? defaultSeats).some((member) => member === name);
}
export function roster(s: { departments?: string[] }) {
  return roles.filter((r) => available(s, r.name));
}

export function modelFor(name: string) {
  const suffix = name === "R&D" ? "RD" : name.toUpperCase().replaceAll(" ", "_");
  return process.env[`EVP_MODEL_${suffix}`] || process.env.EVP_MODEL;
}
