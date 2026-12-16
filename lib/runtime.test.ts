// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { escalations, message, scorecard } from "./board.ts";
import { confirm, form, preview, request } from "./control.ts";
import { digest, edit, read } from "./ledger.ts";
import { convene, infer, office } from "./meet.ts";
import { contextFor, note } from "./operations.ts";
import { endorse, guard, keygen, permit } from "./policy.ts";
import { claim, command, enqueue, recover, runNext, schedule } from "./runtime.ts";

let dir: string, key: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "plenum-runtime-"));
  key = randomUUID();
  vi.stubEnv("EVP_HOME", dir);
  vi.stubEnv("EVP_ORG", "runtime");
  vi.stubEnv("EVP_DIRECTOR_KEY", key);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
const spec = {
  kind: "meeting" as const,
  topic: "Test",
  seats: ["Sales", "Marketing"],
  key: "unique",
  mode: "simulation",
};
async function apply(fields: Record<string, string>) {
  const { id } = await request(fields);
  await confirm(id, digest(await preview(id)), key);
}
it("serializes competing consumers and runs a simulation exactly once", async () => {
  await edit((s) => {
    const job = enqueue(s, spec);
    expect(enqueue(s, spec).id).toBe(job.id);
    expect(() => enqueue(s, { ...spec, topic: "other" })).toThrow();
  });
  const results = await Promise.all([runNext("one"), runNext("two")]);
  expect(results.filter(Boolean)).toHaveLength(1);
  const s = await read();
  expect(s.runtime?.jobs[0]?.state).toBe("completed");
  expect(office(s).meetings).toHaveLength(1);
});
it("recovers interrupted work without replay and freezes pending work", async () => {
  const s = await read();
  const job = enqueue(s, spec, 10);
  claim(s, "one", 11);
  recover(s, 90012);
  expect(job.state).toBe("uncertain");
  const other = enqueue(s, { ...spec, key: "other" }, 90013);
  command(s, "halt");
  expect(claim(s, "two", 90014)).toBeUndefined();
  expect(() => guard(s, "execute")).toThrow();
  command(s, "resume");
  expect(claim(s, "two", 90015)?.id).toBe(other.id);
  command(s, "cancel", other.id);
  expect(other.state).toBe("cancelled");
});
it("schedules once per due day", async () => {
  const s = await read();
  office(s).schedule = "daily";
  const now = Date.parse("2026-10-01T09:01:00Z");
  expect(schedule(s, now)).toBeDefined();
  expect(schedule(s, now + 1)).toBeUndefined();
});
it("requires enrolled signatures on the exact review, preserves emergency stop and enforces roles", async () => {
  const pass = randomUUID();
  for (const name of ["one", "two"]) {
    const pair = await keygen(join(dir, name), pass);
    await apply({
      op: "policy",
      action: "enroll",
      role: "reviewer",
      name,
      days: "1",
      publicKey: pair.publicKey,
    });
  }
  await apply({ op: "policy", action: "limits", dual: "on", cap: "10" });

  const state = await read();
  expect(() => guard(state, "approve", 11)).toThrow("Policy");
  const { id } = await request({ op: "policy", action: "limits", shadow: "on" });
  const hash = digest(await preview(id));
  const file = join(dir, "one");
  await endorse(file, pass, id, digest("different"));
  await expect(confirm(id, hash, key)).rejects.toThrow("reviewer");
  await endorse(file, pass, id, hash);
  await confirm(id, hash, key);
  const shadow = await read();
  expect(() => guard(shadow, "approve")).toThrow("Shadow");
  expect((await read()).governance?.shadow).toBe(true);
  await apply({ op: "halt" });
  vi.stubEnv("PLENUM_IDENTITY_FILE", file);
  vi.stubEnv("PLENUM_IDENTITY_PASSPHRASE", pass);
  await expect(permit(false, read)).rejects.toThrow("role");
  expect((await permit(true, read)).runtime?.halted).toBe(true);
});
it("tracks replies, expired memory and downward targets", async () => {
  const s = await read();
  const m = message(s, "Sales", "Marketing", "Question", undefined, "2026-01-01");
  expect(escalations(s, "2026-02-01")).toHaveLength(1);
  expect(() => message(s, "Legal", "Sales", "Answer", m.id)).toThrow();
  message(s, "Marketing", "Sales", "Answer", m.id);
  expect(escalations(s, "2026-02-01")).toHaveLength(0);
  note(s, form({ kind: "lesson", scope: "Sales", text: "Old advice", expires: "2000-01-01" }));
  expect(contextFor(s, "Sales")).toBe("");
  await apply({
    op: "objective",
    action: "create",
    label: "Wait",
    unit: "seconds",
    owner: "Sales",
    due: "2026-01-01",
    baseline: "10",
    target: "4",
  });
  const goal = scorecard(await read())[0];
  await apply({
    op: "objective",
    action: "update",
    id: goal?.id ?? "",
    value: "7",
    evidence: "Sample",
  });
  expect(scorecard(await read(), "2026-02-01")[0]).toMatchObject({
    percent: 50,
    status: "overdue",
  });
});

it("preserves sealed opinions alongside independent replies to the challenge", async () => {
  const calls: string[] = [];
  await convene(
    "Review",
    "debate",
    false,
    async (name, _mandate, brief) => {
      calls.push(name);
      if (calls.length <= 2) expect(brief).not.toContain("position from");
      if (name === "Chair") expect(brief).toContain("replies");
      return {
        model: "fixture",
        text:
          calls.length <= 2
            ? JSON.stringify({ text: `position from ${name}`, tasks: [] })
            : `position from ${name}`,
        input: 10,
        output: 5,
      };
    },
    spec.seats,
  );
  const m = office(await read()).meetings[0];
  expect(m?.sealed).toHaveLength(2);
  expect(m?.positions).toHaveLength(2);
  expect(m?.replies).toHaveLength(2);
  expect(m?.usage).toHaveLength(6);
  expect(calls.at(-1)).toBe("Chair");
});
it("routes local chat completions with measured usage", async () => {
  vi.stubEnv("EVP_ADAPTER", "openai");
  vi.stubEnv("EVP_MODEL_SALES", "fixture");
  vi.stubEnv("EVP_INFERENCE_PORT", "11434");
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      choices: [{ message: { content: "Evidence" } }],
      usage: { prompt_tokens: 12, completion_tokens: 4 },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  try {
    expect(await infer("Sales", "Review", "Test")).toMatchObject({
      text: "Evidence",
      input: 12,
      output: 4,
    });
    expect(fetcher.mock.calls[0]?.[0]).toBe("http://127.0.0.1:11434/v1/chat/completions");
  } finally {
    vi.unstubAllGlobals();
  }
});
it("records evidence after lease loss without running the job again", async () => {
  const job = await edit((s) => {
    const j = enqueue(s, spec, 100);
    claim(s, "worker", 101);
    recover(s, 100000);
    return j;
  });
  await apply({ op: "reconcile", id: job.id, evidence: "No output found" });
  expect((await read()).runtime?.jobs[0]).toMatchObject({
    state: "uncertain",
    resolution: "No output found",
  });
  expect(await runNext("worker")).toBe(false);
});

it("cancels retries on director pause and preserves the submitted schedule on backoff", async () => {
  const job = await edit((s) => {
    const specAt = { ...spec, runAt: 100, maxAttempts: 2 };
    const j = enqueue(s, specAt, 50);
    j.runAt = 150;
    expect(enqueue(s, specAt, 100).id).toBe(j.id);
    claim(s, "one", 151);
    j.meeting = "round";
    office(s).meetings.push({
      id: "round",
      status: "collecting",
      mode: "independent",
      seats: spec.seats,
      sealed: [],
      positions: [],
      review: "",
      summary: "",
      brief: "Example",
      started: Date.now(),
    });
    return j;
  });
  await apply({ op: "pause", id: "round" });
  const s = await read();
  expect(s.runtime?.jobs.find((j) => j.id === job.id)?.state).toBe("cancelled");
  expect(office(s).meetings[0]?.status).toBe("paused");
});
