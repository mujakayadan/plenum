import { project } from "./initiative.ts";
import { paper } from "./paper.ts";

it("defaults to papers for studies without expanding ordinary project reviews", () => {
  expect(project("Run a benchmark").reporting).toContain("research paper");
  expect(project("Check the idea", undefined, "internal,research").reporting).toContain(
    "papers/<slug>",
  );
  expect(project("Review onboarding")).not.toHaveProperty("reporting");
});

it("escapes TeX syntax, omits private reports and distinguishes overdue from a measured miss", () => {
  const privateText = "private minutes";
  const p = {
    name: "Product",
    model: "fixture",
    text: privateText,
    tasks: [],
    ballot: { choice: "guide", concern: "clear" } as const,
  };
  const votes = [p, { ...p, name: "Finance" }];
  const tex = paper({
    id: "example",
    started: 0,
    status: "complete",
    seats: ["Product", "Finance"],
    sealed: ["Product", "Finance"],
    brief: privateText,
    mode: "independent",
    review: privateText,
    summary: privateText,
    original: votes,
    exchange: votes,
    positions: votes,
    quality: {
      spec: {
        metric: "50% & #1 \\input{private} ^^41 $value_~",
        target: 2,
        choices: ["guide", "other"],
        direction: "at-most",
        days: 1,
        risk: "routine",
      },
      due: new Date(86400000).toISOString(),
      selected: "guide",
      director: [],
      reasons: [],
    },
  });
  expect(tex).toContain("observation is overdue");
  expect(tex).toContain("guide & 2 & 2 & 2");
  expect(tex).toContain("50\\% \\& \\#1");
  expect(tex).not.toMatch(/\\input|\^\^|private minutes|result missed/);
});
