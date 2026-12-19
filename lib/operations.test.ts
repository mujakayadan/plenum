// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { harnessEnv } from "./codex.ts";
import { decide, execute } from "./gate.ts";
import { edit, type Ledger, propose, read } from "./ledger.ts";
import { convene } from "./meet.ts";
import { chairFor, changeTeam, note, performance, reviewWork, workFields } from "./operations.ts";
import { roles, roster } from "./roles.ts";

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}
const key = randomUUID();
beforeEach(() => vi.stubEnv("EVP_DIRECTOR_KEY", key));
afterEach(() => vi.unstubAllEnvs());
function task(s: Ledger, owner: string, dependsOn = "") {
  propose(s, {
    action: "assign",
    ...workFields(s, form({ owner, dependsOn, draft: "Brief" })),
    provider: "Local record only",
    cents: 0,
  });
  const q = s.requests[0];
  if (!q) throw Error();
  return q;
}
it("rechecks availability and accepted prerequisites before consuming an approval", () => {
  const s: Ledger = { events: [], requests: [] };
  expect(roster(s)).toHaveLength(10);
  expect(roles).toHaveLength(15);
  const p = task(s, "Product"),
    q = task(s, "Engineering", p.id);
  const approve = () => decide(s, q.id, q.digest, "approve", key);
  expect(approve).toThrow();
  decide(s, p.id, p.digest, "approve", key);
  execute(s, p.id, p.digest);
  expect(approve).toThrow();
  reviewWork(s, form({ id: p.id, note: "Spec v1", result: "accept" }));
  expect(task(s, "Operations", p.id).terms.artifact).toContain("Spec v1");
  expect(performance(s).find((r) => r.role.name === "Product")?.accepted).toBe(1);
  approve();
  changeTeam(s, form({ role: "Engineering", state: "suspend" }));
  expect(() => execute(s, q.id, q.digest)).toThrow();
  changeTeam(s, form({ role: "Engineering", state: "appoint" }));
  decide(s, p.id, p.digest, "suspend", key);
  expect(() => execute(s, q.id, q.digest)).toThrow();
  changeTeam(s, form({ role: "Engineering", state: "dismiss" }));
  expect(q.status).toBe("revoked");
  changeTeam(s, form({ role: "Operations", state: "suspend" }));
  expect(chairFor(s)).toBe("Neutral");
});
it("isolates department notes and prevents workspace traversal", async () => {
  const path = await mkdtemp(join(tmpdir(), "cabinet-"));
  vi.stubEnv("EVP_HOME", path);
  try {
    await expect(read("../elsewhere")).rejects.toThrow();
    await expect(
      convene("test", "simulation", false, undefined, ["Creative", "Product"]),
    ).rejects.toThrow();
    await edit((s) => {
      changeTeam(s, form({ role: "Creative", state: "appoint" }));
      note(s, form({ kind: "lesson", scope: "Creative", text: "artwork" }));
      note(s, form({ kind: "policy", scope: "Organization", text: "shared policy" }));
    });
    const prompts = new Map<string, string>();
    await convene(
      "test",
      "independent",
      false,
      async (name, _, brief) => {
        prompts.set(name, brief);
        return { text: JSON.stringify({ text: "ok", tasks: [] }), model: "fixture" };
      },
      ["Creative", "Product"],
    );
    expect(prompts.get("Creative")).toContain("artwork");
    expect(prompts.get("Product")).toContain("shared policy");
    expect(prompts.get("Product")).not.toContain("artwork");
    expect(prompts.get("Chair")).not.toContain("artwork");
  } finally {
    await rm(path, { force: true, recursive: true });
  }
});
it("keeps director and plugin credentials out of child environments", () => {
  vi.stubEnv("OPS_MCP_TOKEN", randomUUID());
  expect(harnessEnv()).not.toHaveProperty("EVP_DIRECTOR_KEY");
  expect(harnessEnv()).not.toHaveProperty("OPS_MCP_TOKEN");
});

it("routes returns only to the responsible seat and leaves staffing to the director", () => {
  const s: Ledger = { events: [], requests: [] };
  for (let i = 1; i <= 3; i++) {
    const q = task(s, "Marketing");
    decide(s, q.id, q.digest, "approve", key);
    execute(s, q.id, q.digest);
    reviewWork(s, form({ id: q.id, note: "Generic promise", result: "return" }));
  }
  expect(task(s, "Marketing").terms.artifact).toContain("Generic promise");
  expect(task(s, "Sales").terms.artifact).not.toContain("Generic promise");
  expect(
    performance(s).find((p) => p.role.name === "Marketing")?.coaching.recommendation,
  ).toContain("reassignment");
  expect(roster(s)).toHaveLength(10);
});
