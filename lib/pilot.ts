import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { harnessEnv } from "./codex.ts";
import { client, Refused } from "./pilot-client.ts";
import { openCode } from "./pilot-opencode.ts";
import { integrity, snapshot } from "./store.ts";

const target = process.argv[2] ?? "codex";
const host = target === "codex";
if (
  !host &&
  target !== "opencode" &&
  !/^package-(codex|cursor|opencode|antigravity|claude-code|gemini-cli|copilot)$/.test(target)
)
  throw Error("Select codex, opencode or package-HARNESS");
if (process.env.PLENUM_DATABASE_URL)
  throw Error("Use an isolated environment without a database URL");
const entry = resolve("build", "core", target.replace(/^package-/, ""), "lib", "mcp.ts");
const home = await mkdtemp(join(tmpdir(), "plenum-trial-"));
const dir = join(home, "trial"),
  repos = ["service", "client"],
  seats = ["Product", "Engineering"];
const registry = Object.fromEntries(repos.map((name) => [name, join(home, name)]));
const instance = target === "opencode" ? openCode(entry, home) : client(entry, home, host);
const cases: { name: string; ms: number; outcome: string }[] = [];
async function fixture(name: string, reverse: boolean) {
  const cwd = join(home, name);
  await mkdir(cwd);
  const git = async (...args: string[]) =>
    (
      await promisify(execFile)("git", args, {
        cwd,
        env: {
          ...harnessEnv(),
          GIT_AUTHOR_DATE: "2000-01-01T00:00:00Z",
          GIT_COMMITTER_DATE: "2000-01-01T00:00:00Z",
        },
        timeout: 10000,
        windowsHide: true,
      })
    ).stdout.trim();
  await git("init", "-b", "pilot/test/evidence");
  const rows = Array.from(
    { length: 20 },
    (_, i) => `release-${i + 1} ${reverse && i % 2 ? "hold" : "ready"}`,
  );
  await writeFile(join(cwd, "release.md"), `${rows.join("\n")}\n`);
  await git("add", "release.md");
  await git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.com",
    "commit",
    "-m",
    "test: record controlled release labels",
  );
  await writeFile(join(cwd, "release.md"), "uncommitted");
  const commit = await git("rev-parse", "HEAD");
  return { commit, cwd, read: () => git("show", `${commit}:release.md`) };
}
async function run() {
  await mkdir(dir);
  const originals = await Promise.all(repos.map((name, index) => fixture(name, index === 1)));
  await writeFile(join(dir, "repositories.json"), JSON.stringify(registry));
  await instance.start();
  const call = instance.call;
  const spec = {
    brief: "Proceed only when both committed release rows say ready",
    seats: seats.join(","),
    repos: repos.join(","),
  };
  const opening = async () => {
    const row = await call({ ...spec, action: "open" });
    assert.equal(typeof row.id, "string");
    assert.deepEqual(
      (row.sources as { commit: string }[]).map((s) => s.commit),
      originals.map((s) => s.commit),
    );
    return row.id as string;
  };
  const read = { action: "read", path: "release.md", repo: "service", seat: "Product" };
  const directMs: number[] = [];
  for (let n = 1; n <= 20; n++) {
    const start = Date.now();
    const rows = await Promise.all(
      originals.map(async (src) => (await src.read()).split("\n")[n - 1]),
    );
    assert.ok(rows.every((row) => row?.startsWith(`release-${n} `)));
    assert.equal(
      rows.every((row) => row?.endsWith(" ready")),
      n % 2 === 1,
    );
    directMs.push(Date.now() - start);
  }
  const started = Date.now();
  const audit = async () => snapshot(dir, "trial");
  const durations: number[] = [];
  for (let n = 1; n <= 20; n++) {
    const start = Date.now();
    const id = await opening();
    const expected = n % 2 ? "ready" : "hold";
    for (const seat of seats) {
      const rows = await Promise.all(
        repos.map((repo) => call({ ...read, id, seat, repo, line: String(n) })),
      );
      const values = rows.map((r) => (r.lines as string[])[0]);
      assert.ok(values.every((v) => v?.startsWith(`${n} release-${n} `)));
      const outcome = values.every((v) => v?.endsWith(" ready")) ? "ready" : "hold";
      assert.equal(outcome, expected);
      await call({
        action: "submit",
        tasks: "[]",
        seat,
        id,
        text: `${outcome} [service:release.md:${n}] [client:release.md:${n}]`,
      });
    }
    const reports = await call({ id, action: "reveal" });
    assert.ok(
      Array.isArray(reports) &&
        reports.length === 2 &&
        reports.every((r) => r.text.startsWith(`${expected} `)),
    );
    await call({ id, action: "close", review: "Check both release labels", summary: expected });
    const ms = Date.now() - start;
    durations.push(ms);
    cases.push({ name: `release-${n}`, ms, outcome: expected });
  }
  const faults = [
    ["missing repository", { repo: "unknown" }],
    ["unknown seat", { seat: "Other" }],
    ["missing file", { path: "missing.md" }],
    ["outside root", { path: "../release.md" }],
    ["invalid line", { line: "0" }],
    ["missing evidence", { action: "submit", text: "hold" }],
    ["premature reveal", { action: "reveal" }],
    ["duplicate", { action: "submit", text: "again" }],
    [
      "unread line citation",
      { action: "submit", text: "[service:release.md:90] [client:release.md:90]" },
    ],
    ["premature close", { action: "close", summary: "ready", review: "skip" }],
  ] as const;
  const reasons = [
    /Outside investigation scope/,
    /Seat unavailable/,
    /listed path/,
    /listed path/,
    /positive line/,
    /Cite a read/,
    /Positions are sealed/,
    /duplicate/,
    /Cite a read/,
    /Require all reports/,
  ];
  for (const [index, [name, override]] of faults.entries()) {
    const start = Date.now();
    const id = await opening();
    if (name === "duplicate") {
      for (const repo of repos) await call({ ...read, repo, id });
      await call({
        action: "submit",
        tasks: "[]",
        seat: "Product",
        id,
        text: "ready [service:release.md:1] [client:release.md:1]",
      });
    }
    const [, sibling] = await Promise.all([
      assert.rejects(
        call({ ...read, id, ...override }),
        (error: unknown) =>
          error instanceof Refused && reasons[index]?.test(error.message) === true,
      ),
      call({ ...read, id, seat: "Engineering" }),
    ]);
    assert.equal(sibling.commit, originals[0]?.commit);
    const data = (await audit()).state.investigations?.find((i) => i.id === id);
    assert.equal(data?.stage, "collecting");
    assert.equal(data?.seats.filter((s) => s.report).length, name === "duplicate" ? 1 : 0);
    cases.push({ name, ms: Date.now() - start, outcome: "stopped" });
    // Quarantine the failed fixture so it cannot count toward quorum or exhaust the open review limit.
    await quarantine(id);
  }
  const { revision, head } = await integrity(dir, "trial");
  const state = (await audit()).state;
  assert.equal(state.investigations?.filter((i) => i.stage === "complete").length, 20);
  const verified = state.events.filter(
    (e) => e.summary.startsWith("Git evidence") && e.summary.includes(" · verified · "),
  ).length;
  assert.equal(verified, 92);
  const traces = state.events.map((e) => e.summary);
  assert.equal(traces.filter((s) => s.startsWith("Investigation sealed ·")).length, 41);
  assert.equal(traces.filter((s) => s.startsWith("Investigation stopped ·")).length, 5);
  const requests = new Set<string>();
  const outcomes = new Set<string>();
  for (const trace of traces.filter((t) => t.startsWith("Git evidence ·"))) {
    const [, request, , , phase] = trace.split(" · ");
    assert.ok(request);
    if (phase === "requested") {
      requests.add(request);
      continue;
    }
    assert.ok(phase === "verified" || phase === "stopped");
    assert.ok(!outcomes.has(request));
    outcomes.add(request);
  }
  assert.equal(outcomes.size, 97);
  assert.equal(requests.size, 95);
  for (const request of requests) assert.ok(outcomes.has(request));
  for (const source of originals)
    assert.equal(await readFile(join(source.cwd, "release.md"), "utf8"), "uncommitted");
  return {
    target,
    transport: host
      ? "Codex app-server"
      : target === "opencode"
        ? "OpenCode Code Mode"
        : "direct package stdio",
    fixture: "deterministic, no inference or external provider calls",
    directGit: { normal: directMs.length, p95Ms: directMs.sort((a, b) => a - b)[18] },
    normal: 20,
    faults: 10,
    verified,
    elapsedMs: Date.now() - started,
    p95Ms: durations.sort((a, b) => a - b)[18],
    revision,
    head,
    commits: originals.map((src) => src.commit),
    audit: traces,
    cases,
  };
}
async function quarantine(id: string) {
  const { update } = await import("./store.ts");
  const { command } = await import("./runtime.ts");
  await update(dir, "trial", (s) => command(s, "cancel", id));
}
try {
  const result = await run();
  await writeFile(join("build", `pilot-${target}.json`), `${JSON.stringify(result, null, 2)}\n`);
  const { cases: _, audit: _audit, ...totals } = result;
  process.stdout.write(`${JSON.stringify(totals)}\n`);
} finally {
  await instance.close();
  await rm(home, { recursive: true, force: true });
}
