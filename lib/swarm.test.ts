// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { confirm, preview, request } from "./control.ts";
import { digest, edit, read } from "./ledger.ts";
import { policy } from "./policy.ts";
import { proposals, taskList } from "./tasks.ts";
import { tools } from "./tools.ts";

const key = randomUUID();
let home: string;
beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "evp-team-"));
  vi.stubEnv("EVP_HOME", home);
  vi.stubEnv("PLENUM_DATABASE_URL", undefined);
  vi.stubEnv("EVP_DIRECTOR_KEY", key);
  vi.stubEnv("EVP_MODEL", "fixture");
  vi.stubEnv("EVP_ADAPTER", "ollama");
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await rm(home, { recursive: true, force: true });
});
const draft = {
  deliverable: "Write a community introduction",
  criteria: "Include a measurable trial",
  days: 3,
  priority: 1,
};
async function plan(executor = "local") {
  for (const from of ["Marketing", "Product", "Sales"])
    await tools.plenum_report?.run({
      from,
      to: "Board",
      text: "Project evidence",
      tasks: JSON.stringify([{ ...draft, deliverable: `${draft.deliverable} ${from}` }]),
    });
  const ids = taskList(await read()).map((t) => t.id);
  const fields = { op: "swarm", tasks: ids.join(","), executor };
  const { id } = await request(fields);
  return { id, fields, hash: digest(await preview(id)) };
}
it("starts only approved tasks, bounds concurrency and keeps independent results", async () => {
  let active = 0,
    peak = 0;
  const calls = vi.fn(async (_url: string, init: RequestInit) => {
    active++;
    peak = Math.max(active, peak);
    const prompt = JSON.parse(String(init.body)).messages[1].content;
    await new Promise((resolve) => setTimeout(resolve, 50));
    active--;
    if (prompt.includes("Marketing")) throw Error("unavailable");
    return Response.json({ message: { content: "Draft output" } });
  });
  vi.stubGlobal("fetch", calls);
  const { id, hash, fields } = await plan();
  expect((await preview(id)).swarm).toHaveLength(3);
  expect((await read()).requests).toHaveLength(0);
  await expect(confirm(id, hash, "wrong")).rejects.toThrow();
  await expect(confirm(id, "stale", key)).rejects.toThrow();
  expect(calls).not.toHaveBeenCalled();
  await confirm(id, hash, key);
  const state = await read();
  expect(calls).toHaveBeenCalledTimes(3);
  expect(peak).toBe(2);
  expect(new Set(state.requests.map((q) => q.receipt)).size).toBe(3);
  expect(taskList(state).filter((t) => t.state === "ready")).toHaveLength(2);
  expect(taskList(state, "Marketing")[0]?.state).toBe("failed");
  await expect(confirm(id, hash, key)).rejects.toThrow();
  await expect(request(fields)).rejects.toThrow();
  expect(calls).toHaveBeenCalledTimes(3);
});
it("blocks changed scope, duplicate IDs and hosted policy denial", async () => {
  await edit((s) => {
    policy(s).hosted = true;
  });
  const { id, hash, fields } = await plan("codex");
  await expect(
    request({ ...fields, tasks: [fields.tasks, fields.tasks].join(",") }),
  ).rejects.toThrow();
  await edit((s) => {
    policy(s).hosted = false;
  });
  await expect(confirm(id, hash, key)).rejects.toThrow("Policy");
  expect((await read()).requests).toHaveLength(0);
  const next = await request({ ...fields, executor: "local" });
  const before = digest(await preview(next.id));
  await edit((s) => {
    policy(s).version++;
  });
  await expect(confirm(next.id, before, key)).rejects.toThrow("changed");
  expect((await read()).runtime?.jobs ?? []).toHaveLength(0);
});
it("declines without dispatch and rejects unsafe task shapes", async () => {
  const { id, hash } = await plan();
  await confirm(id, hash, key, true);
  expect((await read()).requests).toHaveLength(0);
  for (const value of [
    [draft, draft],
    [{ ...draft, days: -1 }],
    [{ ...draft, priority: 10 }],
    [{ ...draft, criteria: "" }],
    {},
  ])
    expect(() => proposals(value)).toThrow();
});
