// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decide, execute } from "./gate.ts";
import { edit, type Ledger, propose, read } from "./ledger.ts";
import { type Ask, convene, deliberate, due, office } from "./meet.ts";

import { defaultSeats } from "./roles.ts";

const key = randomUUID();
beforeEach(() => {
  vi.stubEnv("EVP_DIRECTOR_KEY", key);
  vi.stubEnv("EVP_ORG", "test");
});
afterEach(() => vi.unstubAllEnvs());
function fixture() {
  const s: Ledger = { requests: [], events: [] };
  propose(s, {
    action: "assign",
    recipient: "Sales",
    provider: "Plenum",
    artifact: "pilot",
    cents: 0,
  });
  const q = s.requests[0];
  if (!q) throw Error();
  return { s, q };
}
it("requires a human grant, binds exact terms and consumes once", () => {
  const { s, q } = fixture();
  expect(() => execute(s, q.id, q.digest)).toThrow();
  expect(() => decide(s, q.id, q.digest, "approve", "")).toThrow();
  decide(s, q.id, q.digest, "approve", key);
  q.terms.cents = 1;
  expect(() => execute(s, q.id, q.digest)).toThrow();
  q.terms.cents = 0;
  expect(() => execute(s, q.id, q.digest, q.terms.expires)).toThrow();
  vi.stubEnv("EVP_ORG", "other");
  expect(() => execute(s, q.id, q.digest)).toThrow();
  vi.stubEnv("EVP_ORG", "test");
  expect(execute(s, q.id, q.digest)).toBe(q.receipt);
  expect(() => execute(s, q.id, q.digest)).toThrow();
  decide(s, q.id, q.digest, "suspend", key);
  decide(s, q.id, q.digest, "terminate", key);
  expect(q.status).toBe("terminated");
});
it("honors revocation and requires the signing key", () => {
  const { s, q } = fixture();
  decide(s, q.id, q.digest, "approve", key);
  vi.stubEnv("EVP_DIRECTOR_KEY", randomUUID());
  expect(() => execute(s, q.id, q.digest)).toThrow();
  vi.stubEnv("EVP_DIRECTOR_KEY", key);
  decide(s, q.id, q.digest, "revoke", key);
  expect(() => execute(s, q.id, q.digest)).toThrow();
});
it("seals each opinion until every role has answered", async () => {
  const seen: string[] = [];
  const ask: Ask = async (name, mandate, brief) => {
    const finding = `Need: New contributors need a verified first run [first:README.md:1]
Difference: Portable setup avoids duplicate installation
A: Publish a minimal walkthrough
B: Run a live workshop
C: Offer individual onboarding
Decision: Choose A for reach over the two staffed options
Risk: Written instructions can go stale
Test: Stop if fewer than 3 of 5 finish in one week`;
    if (mandate.includes("critique EVP"))
      return { model: "fixture", text: "How can users detect a stale walkthrough?" };
    if (mandate.includes("Response:"))
      return {
        model: "fixture",
        text: JSON.stringify({
          text: `${finding}\nResponse: Include a cold-start test for each release`,
          tasks: [],
        }),
      };
    if (name === "Chair" || name === "Challenger") {
      expect(seen).toHaveLength(defaultSeats.length);
      for (const role of seen) expect(brief).toContain(role);
    } else {
      expect(brief).toBe("common");
      expect(mandate).toContain("tracking");
      seen.push(name);
    }
    return {
      model: "fixture",
      text: ["Chair", "Challenger"].includes(name)
        ? name
        : JSON.stringify({ text: `${finding} ${name}`, tasks: [] }),
    };
  };
  const result = await deliberate("adversarial", "common", ask, async () => true);
  expect(result.review).toBe("Challenger");
  expect(result.positions).toHaveLength(defaultSeats.length);
  expect(result.summary).toContain("Chair");
});
it("skips unchanged work and duplicate days", () => {
  const c = office(fixture().s);
  c.schedule = "weekly";
  const monday = new Date("2026-12-14T09:00:00Z");
  expect(due(c, monday)).toBe(true);
  c.lastDay = "2026-12-14";
  expect(due(c, monday)).toBe(false);
  c.lastDay = "";
  c.lastRevision = c.revision;
  expect(due(c, monday)).toBe(false);
});
it("serializes writes, separates organizations and fails closed on a missing position", async () => {
  const path = await mkdtemp(join(tmpdir(), "evp-"));
  vi.stubEnv("EVP_HOME", path);
  try {
    await Promise.all(Array.from({ length: 6 }, () => edit((s) => office(s).revision++)));
    expect(office(await read()).revision).toBe(6);
    await expect(
      convene("brief", "independent", false, async (name) => {
        if (name === "Legal") throw Error();
        return { model: "fixture", text: JSON.stringify({ text: "okay", tasks: [] }) };
      }),
    ).rejects.toThrow();
    expect(office(await read()).meetings[0]).toMatchObject({
      status: "failed",
      positions: [],
      summary: "",
    });
    vi.stubEnv("EVP_ORG", "second");
    expect(office(await read()).meetings).toHaveLength(0);
  } finally {
    await rm(path, { recursive: true, force: true });
  }
});
it("reveals only invited seats and skips the chair after a pause", async () => {
  const calls: string[] = [];
  const ask: Ask = async (name) => {
    calls.push(name);
    return { model: "local", text: JSON.stringify({ text: name, tasks: [] }) };
  };
  await expect(
    deliberate("independent", "test", ask, async () => false, ["HR", "Sales"]),
  ).rejects.toThrow();
  expect(calls).toEqual(["Sales", "HR"]);
});
