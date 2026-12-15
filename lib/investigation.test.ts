// @vitest-environment node

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { confirm, preview, request } from "./control.ts";
import { duePlan } from "./inquiry-worker.ts";
import { investigate } from "./investigation.ts";
import { digest, edit, read, root } from "./ledger.ts";
import { office } from "./meet.ts";
import { command, schedule, tick } from "./runtime.ts";

let dir: string, repo: string, key: string;
const git = (...args: string[]) =>
  promisify(execFile)("git", args, { cwd: repo, windowsHide: true });
const spec = {
  repos: "first,second",
  brief: "Compare release readiness",
  seats: "Engineering,Product",
};
async function decide(schedule: string) {
  const { id } = await request({ op: "investigation", ...spec, schedule });
  await confirm(id, digest(await preview(id)), key);
}
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "plenum-case-"));
  repo = join(dir, "fixture");
  key = randomUUID();
  vi.stubEnv("EVP_HOME", dir);
  vi.stubEnv("EVP_ORG", "pilot");
  vi.stubEnv("EVP_DIRECTOR_KEY", key);
  await mkdir(root());
  await mkdir(repo);
  await git("init", "-b", "pilot/feat/evidence");
  await writeFile(join(repo, "README.md"), "Verified release\nNext steps\n");
  await writeFile(join(repo, "secrets.json"), "{}");
  await git("add", "README.md", "secrets.json");
  await git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.com",
    "commit",
    "-m",
    "test: record evidence",
  );
  await writeFile(join(repo, "README.md"), "Private edit");
  await writeFile(join(root(), "repositories.json"), JSON.stringify({ first: repo, second: repo }));
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(dir, { recursive: true, force: true });
});
it("requires pinned inspected evidence, withholds partial reports and rejects replays", async () => {
  const run = investigate.run;
  const { id } = (await run({ ...spec, action: "open" })) as { id: string };
  const fields = { id, seat: "Engineering", repo: "first", action: "read", path: "README.md" };
  expect(await run({ action: "probe", repos: spec.repos })).toHaveLength(2);
  expect(await run(fields)).toMatchObject({ lines: ["1 Verified release", "2 Next steps", "3 "] });
  for (const path of ["secrets.json", "../README.md", ".git/config", "--help"])
    await expect(run({ ...fields, path })).rejects.toThrow();
  await expect(run({ ...fields, repo: "third" })).rejects.toThrow("scope");
  const submit = {
    id,
    seat: "Engineering",
    action: "submit",
    text: "Check [first:README.md:1] [second:README.md:2]",
  };
  await expect(run(submit)).rejects.toThrow("Cite");
  await run({ ...fields, repo: "second" });
  await expect(run({ ...submit, text: submit.text.replace(":2]", ":25]") })).rejects.toThrow(
    "Cite",
  );
  await run(submit);
  await expect(run(submit)).rejects.toThrow("duplicate");
  await expect(run({ id, action: "reveal" })).rejects.toThrow("sealed");
  for (const repo of ["first", "second"]) await run({ ...fields, repo, seat: "Product" });
  await run({ ...submit, seat: "Product" });
  expect(await run({ id, action: "reveal" })).toHaveLength(2);
  const close = { id, action: "close", review: "Check evidence", summary: "Hold for confirmation" };
  await run(close);
  await expect(run(close)).rejects.toThrow();
  expect(office(await read()).meetings[0]?.sources).toHaveLength(2);
}, 20000);
it("executes an approved schedule once through the local model tool loop, challenge and chair", async () => {
  vi.stubEnv("EVP_MODEL", "fixture");
  vi.stubEnv("EVP_ADAPTER", "ollama");
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, opts: RequestInit) => {
      calls++;
      const msgs = JSON.parse(String(opts.body)).messages;
      const input = JSON.parse(msgs[1].content);
      const index = input.history?.length;
      const answer =
        index === 2 || index === 3
          ? JSON.stringify({
              action: "read",
              repo: index === 2 ? "first" : "second",
              path: "README.md",
            })
          : index === 4
            ? JSON.stringify({
                action: "submit",
                text: "Review [first:README.md:1] [second:README.md:2]",
              })
            : input.challenge
              ? "Chair summary"
              : "Challenge";
      return Response.json({ message: { content: answer } });
    }),
  );
  await decide("once");
  await tick("worker");
  await tick("worker");
  const s = await read();
  expect(calls).toBe(8);
  expect(office(s).meetings[0]?.usage).toHaveLength(8);
  expect(s.runtime?.jobs).toHaveLength(1);
  expect(s.runtime?.jobs[0]?.state).toBe("completed");
  expect(office(s).meetings[0]).toMatchObject({ review: "Challenge", summary: "Chair summary" });
  expect(s.investigations?.[0]?.seats.every((d) => d.reads.length === 2)).toBe(true);
}, 20000);
it("deduplicates calendar windows and cancels a queued run on disable", async () => {
  await decide("weekly");
  const monday = Date.parse("2026-12-14T09:00:00Z");
  await edit((s) => {
    expect(duePlan(s, monday - 1)).toBe(false);
    schedule(s, monday);
    schedule(s, monday + 1);
    expect(s.runtime?.jobs).toHaveLength(1);
    expect(duePlan(s, monday + 86400000)).toBe(false);
    expect(duePlan(s, monday + 7 * 86400000)).toBe(true);
  });
  await decide("off");
  expect((await read()).runtime?.jobs[0]?.state).toBe("cancelled");
  await decide("daily");
  await edit((s) => {
    command(s, "halt");
    expect(duePlan(s, monday)).toBe(false);
  });
});
it("stops before inference on changed repository approval", async () => {
  await decide("once");
  await writeFile(join(root(), "repositories.json"), "{}");
  const mock = vi.fn();
  vi.stubGlobal("fetch", mock);
  await tick("worker");
  expect(mock).not.toHaveBeenCalled();
  expect((await read()).runtime?.jobs[0]?.state).toBe("failed");
});

import { policy } from "./policy.ts";
import { actor } from "./store.ts";

it("binds seats to active operators and stops after a policy change", async () => {
  const ids = [randomUUID(), randomUUID()];
  await edit((s) => {
    policy(s).principals = ids.map((id) => ({
      id,
      name: id,
      key: "fixture",
      role: "operator",
      revoked: false,
      expires: Date.now() + 60000,
    }));
  });
  const run = (i: number, f: Record<string, string>) =>
    actor.run(`operator:${ids[i]}`, () => investigate.run(f));
  const open = { ...spec, action: "open" };
  await expect(run(0, open)).rejects.toThrow("registered");
  await expect(run(0, { ...open, operators: [ids[0], ids[0]].join(",") })).rejects.toThrow(
    "distinct",
  );
  const { id } = (await run(0, { ...open, operators: ids.join(",") })) as { id: string };
  const fields = { id, action: "read", seat: "Engineering", repo: "first", path: "README.md" };
  await expect(run(1, fields)).rejects.toThrow("another operator");
  await expect(run(1, { ...fields, action: "submit", text: "confidential note" })).rejects.toThrow(
    "another operator",
  );
  await run(0, fields);
  await edit((s) => {
    policy(s).version++;
  });
  await expect(run(0, fields)).rejects.toThrow("unavailable");
  const events = (await read()).events.map((e) => e.summary).join("\n");
  expect(events).toContain("Investigation stopped · submit");
  expect(events).toContain("verified");
  expect(events).not.toContain("confidential note");
});
