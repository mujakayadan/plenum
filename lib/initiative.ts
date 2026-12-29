import { roles } from "./roles.ts";

const goals = {
  "open-source": "discovery, successful installs, repeat use and contributions",
  commercial: "customer outcomes, retention, sustainable margins and acquisition cost",
  "public-benefit": "beneficiaries reached, accessibility and measurable outcomes",
  internal: "time saved, reliability and adoption by the intended team",
  research: "reproducibility, learning and independent validation",
  creative: "audience, engagement and artistic goals",
  personal: "learning, enjoyment and the owner's goals",
};
export const projectFields = {
  stage: "build, analyze or improve",
  purpose:
    "Comma-separated open-source, commercial, public-benefit, internal, research, creative or personal",
};
export function project(brief: string, stage?: string, purpose?: string) {
  const phase =
    stage ??
    (/\b(build|create|design|new|start)\b/i.test(brief)
      ? "build"
      : /\b(improve|grow|expand|enhance)\b/i.test(brief)
        ? "improve"
        : "analyze");
  if (!["build", "analyze", "improve"].includes(phase))
    throw Error("Choose build, analyze or improve");
  const purposes = purpose?.split(",").map((p) => p.trim()) ?? [];
  if (purposes.some((p) => !Object.hasOwn(goals, p)) || new Set(purposes).size !== purposes.length)
    throw Error("Choose distinct supported purposes");
  return {
    stage: phase,
    objective:
      phase === "build"
        ? "Define beneficiaries, validate need and design a first-use and discovery experiment before launch. Do not invent existing traffic."
        : phase === "improve"
          ? "Compare the baseline with the last decision and define a measurable change and rollback condition."
          : "Audit current evidence, missed opportunities, risks and gaps before proposing changes.",
    purposes,
    success: purposes.length
      ? purposes.map((p) => goals[p as keyof typeof goals])
      : ["Determine beneficiaries and success from evidence. Flag uncertain purpose."],
  };
}
export function broad(brief: string) {
  if (
    /\b(timeout|bug|error|incident|exception|vulnerability|regression|stack trace|failing test)\b/i.test(
      brief,
    )
  )
    return false;
  return (
    /\b(apps?|applications?|projects?|products?|repos?|repositories|repository|startup|company|organization|business|platform|game|website|portfolio|plenum|board|cabinet)\b/i.test(
      brief,
    ) || /^\s*(investigate|analy[sz]e|improve|build|assess|review|create)\b/i.test(brief)
  );
}
export const categoryVerification =
  'Category & Differentiation Verification: read and cite README.md and ARCHITECTURE.md to verify the core value proposition, participant/actor model (for example, multi-human + multi-agent shared rooms versus single-player IDE tools) and workflow boundaries before evaluating competitive moat or pricing power; never assert an "only defensible moat" or "zero pricing power" without feature-by-feature competitor evidence, and label unverified competitor comparisons as hypotheses.';
export const chairThesisDuty =
  'Challenge any seat that narrows positioning, claims an "only defensible moat" or asserts "zero pricing power" without citing and verifying the founder\'s documented category thesis, participant/actor model and workflow boundaries in README.md and ARCHITECTURE.md, and keep unverified competitor comparisons labeled as hypotheses.';
const thesisSeats = new Set<string>(["Sales", "Marketing", "Product", "R&D", "Strategy"]);
const questions: Record<(typeof roles)[number]["name"], string> = {
  Sales:
    "Who benefits, and which communities or partners could help distribution without charging users?",
  Marketing:
    "Check awareness, positioning, homepage, topics, stars, forks, traffic and referral gaps when applicable. Propose an organic experiment and audience-specific LinkedIn or Reddit drafts if suitable. Check community rules before recommending publication.",
  Product:
    "Can a newcomer understand the value and complete a first task? Identify the smallest useful change.",
  Security: "Which trust boundary, permission or data exposure needs attention?",
  Legal: "Check distribution rights, licensing, contributor terms, privacy and public claims.",
  HR: "What skills or contributor support are missing? Consider existing capacity before recruiting.",
  "R&D": "What emerging alternative or experiment might invalidate our assumptions?",
  Finance:
    "Estimate maintenance cost per successful outcome and the cost of doing nothing. Separate observed and unknown costs.",
  Engineering:
    "Which technical limitation blocks adoption? Define a reproducible acceptance check.",
  Operations:
    "Which commitments stalled? Reconcile prior decisions, blockers and next review dates. When chairing, challenge any seat that narrows positioning without verifying the founder's documented category thesis.",
  "Customer Success": "Test onboarding friction, support gaps and repeat usage.",
  Intelligence:
    "Check provenance and missing denominators. Separate automation and CI clones from human adoption. Stars are not installs.",
  Infrastructure: "Check reliability, capacity, recovery and hosting costs.",
  Creative:
    "Would a short demo, accessible screenshots or a visual walkthrough improve understanding? Specify an asset brief.",
  Strategy:
    "Consider ecosystem fit, partnerships, competing approaches and opportunity cost, and challenge positioning that ignores the documented category thesis.",
};
const substitutes: Record<string, string> = {
  "Customer Success": "Product",
  Intelligence: "Finance",
  Creative: "Marketing",
  Infrastructure: "Engineering",
  Strategy: "Operations",
};
export const initiative =
  "Look beyond the immediate request for overlooked opportunities and risks. Do not assume monetization. Separate observations, missing evidence and hypotheses. Recommend one measurable next step with owner, collaborator, deadline, review trigger and required approvals, or explain why no action is warranted. Draft only. Never publish, spend or commit.";
export function assignments(seats: readonly string[], full: boolean) {
  return seats.map((name) => {
    const role = roles.find((r) => r.name === name);
    if (!role) throw Error("Unknown department");
    const coverage = full
      ? roles
          .filter(
            (r) =>
              !seats.includes(r.name) &&
              (seats.includes(substitutes[r.name] ?? "")
                ? substitutes[r.name]
                : seats.includes("Operations")
                  ? "Operations"
                  : seats[0]) === name,
          )
          .map((r) => r.name)
      : [];
    const needsThesisGrounding =
      thesisSeats.has(role.name) || coverage.some((covered) => thesisSeats.has(covered));
    const inquiry = [
      questions[role.name],
      ...(needsThesisGrounding ? [categoryVerification] : []),
      ...coverage.map((n) => `Also cover ${n}: ${questions[n]}`),
      initiative,
    ].join(" ");
    return { ...role, coverage, inquiry };
  });
}
export function calendar(schedule: string, date: Date) {
  if (date.getUTCHours() < 9) return false;
  switch (schedule) {
    case "daily":
      return true;
    case "weekly":
      return date.getUTCDay() === 1;
    case "monthly":
      return date.getUTCDate() === 1;
    case "quarterly":
      return date.getUTCDate() === 1 && date.getUTCMonth() % 3 === 0;
    default:
      return false;
  }
}
export function agenda(schedule: string) {
  switch (schedule) {
    case "daily":
      return "Prioritize new exceptions, urgent risks and emerging opportunities.";
    case "weekly":
      return "Review departmental progress, handoffs and overdue commitments.";
    case "monthly":
      return "Assess organizational health, awareness, onboarding and outcomes.";
    case "quarterly":
      return "Revisit strategy, purpose, investments and opportunity costs.";
    default:
      return "Check changes and propose follow-up.";
  }
}
export type ProjectReview = ReturnType<typeof project> & {
  full: boolean;
  visibility: Awaited<ReturnType<typeof import("./visibility.ts").visibility>>;
  previous?: { id: string; summary: string; outcome?: string };
};
