// @vitest-environment node
import { randomUUID } from "node:crypto";
import { BudgetError, postEntry, report } from "./finance.ts";
import { decide, execute } from "./gate.ts";
import { type Ledger, propose } from "./ledger.ts";

const key = randomUUID();
beforeEach(() => vi.stubEnv("EVP_DIRECTOR_KEY", key));
afterEach(() => vi.unstubAllEnvs());
function setup() {
  const s: Ledger = { requests: [], events: [] };
  function add() {
    propose(s, {
      action: "appoint",
      recipient: "Artist",
      department: "Marketing",
      provider: "Agora",
      cents: 450,
      artifact: "offer",
    });
    const q = s.requests[0];
    if (!q) throw Error();
    return q;
  }
  function post(data: Record<string, string>, now?: number) {
    const f = new FormData();
    for (const [k, v] of Object.entries(data)) f.set(k, v);
    postEntry(s, f, now);
  }
  function limit(owner: string, amount: string) {
    post({ operation: "limit", owner, amount });
  }
  return { s, add, post, limit };
}
it("reserves once across approvals and rechecks after a cap cut", () => {
  const { s, add, limit } = setup(),
    a = add(),
    b = add();
  const approve = () => decide(s, a.id, a.digest, "approve", key);
  expect(approve).toThrow(BudgetError);
  limit("Organization", "20");
  expect(approve).toThrow(BudgetError);
  limit("Marketing", "4.50");
  approve();
  expect(report(s).total).toMatchObject({ pending: 450, reserved: 450, actual: 0 });
  expect(() => decide(s, b.id, b.digest, "approve", key)).toThrow(BudgetError);
  limit("Organization", "4.49");
  expect(() => execute(s, a.id, a.digest)).toThrow(BudgetError);
  expect(a.status).toBe("approved");
  expect(report(s, a.terms.expires).total.reserved).toBe(0);
  decide(s, a.id, a.digest, "revoke", key);
  expect(report(s).total.reserved).toBe(0);
});
it("settles and voids without counting an estimate as an expense", () => {
  const { s, add, post, limit } = setup(),
    a = add();
  limit("Organization", "10");
  limit("Marketing", "5");
  decide(s, a.id, a.digest, "approve", key);
  execute(s, a.id, a.digest);
  const data = { operation: "expense", reference: "invoice", amount: "5.35", request: a.id };
  post(data);
  expect(report(s).total).toMatchObject({ reserved: 0, actual: 535, available: 465 });
  expect(() => post({ ...data, reference: "other" })).toThrow();
  post({ operation: "void", reference: "invoice" });
  expect(report(s).total).toMatchObject({ reserved: 450, actual: 0 });
  decide(s, a.id, a.digest, "terminate", key);
  expect(report(s).total.reserved).toBe(0);
});
it("uses integer cents, unique references, UTC periods and a visible run rate", () => {
  const { s, post, limit } = setup();
  limit("Organization", "100");
  const d = Date.parse("2028-02-10T10:00:00Z");
  const record = {
    operation: "expense",
    owner: "R&D",
    reference: "compute",
    agent: "lab",
    amount: "10.00",
  };
  expect(() => post({ ...record, amount: "10.001" }, d)).toThrow();
  post(record, d);
  expect(() => post(record, d)).toThrow();
  expect(report(s, d).total).toMatchObject({ actual: 1000, forecast: 2900 });
  expect(report(s, Date.parse("2028-03-01T00:00:00Z")).total).toMatchObject({
    actual: 0,
    available: 10000,
  });
});
