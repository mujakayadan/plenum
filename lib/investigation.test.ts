// @vitest-environment node

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { confirm, preview, request } from "./control.ts";
import { specification } from "./decision.ts";
import { duePlan } from "./inquiry-worker.ts";
import { investigate } from "./investigation.ts";
import { digest, edit, read, root } from "./ledger.ts";
import { deliberate, office } from "./meet.ts";
import { command, schedule, tick } from "./runtime.ts";

const finding = `Need: New contributors need a verified first run [first:README.md:1]
Difference: Portable setup avoids duplicate installation
A: Publish a minimal walkthrough
B: Run a live workshop
C: Offer individual onboarding
Decision: Choose A for reach over the two staffed options
Risk: Written instructions can go stale
Test: Stop if fewer than 3 of 5 finish in one week`;
const revision = `${finding}\nResponse: Include a cold-start test for each release`;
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
    tasks: "[]",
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
                tasks: [],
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

import { calendar, project } from "./initiative.ts";
import { defaultSeats, names } from "./roles.ts";
import { tools } from "./tools.ts";

it("routes broad requests across every active department and keeps issue reviews focused", async () => {
  const route = tools.plenum_cabinet?.run;
  if (!route) throw Error("Missing cabinet");
  for (const brief of ["Build a new game", "Investigate two repositories", "Improve our app"]) {
    const review = (await route({ brief, purpose: "open-source,public-benefit" })) as {
      recommended: { name: string; coverage: string[]; inquiry: string }[];
    };
    expect(review.recommended.map((r) => r.name)).toEqual(defaultSeats);
    expect(review.recommended.flatMap((r) => [r.name, ...r.coverage]).sort()).toEqual(
      [...names].sort(),
    );
    expect(review.recommended.find((r) => r.name === "Marketing")?.inquiry).toContain("LinkedIn");
  }
  expect(await route({ brief: "Investigate an MCP timeout" })).toMatchObject({
    scope: "focused",
    recommended: [
      { name: "Engineering", coverage: [] },
      { name: "Product", coverage: [] },
    ],
  });
  expect(await route({ brief: "Review the launch architecture" })).toMatchObject({ scope: "full" });
  const focused = (await route({
    scope: "focused",
    brief: "launch architecture cost security and marketing",
  })) as { recommended: unknown[] };
  expect(focused.recommended).toHaveLength(3);
  expect(await route({ seat: "Security" })).toMatchObject({ recommended: [{ name: "Security" }] });
  expect(() => project("test", "analyze", "unknown")).toThrow();
  expect(calendar("monthly", new Date("2027-02-01T09:00:00Z"))).toBe(true);
  expect(calendar("quarterly", new Date("2027-02-01T09:00:00Z"))).toBe(false);
  expect(calendar("quarterly", new Date("2027-04-01T09:00:00Z"))).toBe(true);
});

it("queues only approved event types once per plan and day", async () => {
  const event = { action: "event", event: "feedback", id: "none" };
  await expect(investigate.run(event)).rejects.toThrow("approved");
  await decide("event");
  const s = await read();
  event.id = s.plan?.id ?? "";
  expect(duePlan(s, Date.now())).toBe(false);
  await expect(investigate.run({ ...event, event: "other" })).rejects.toThrow();
  expect(await investigate.run(event)).toEqual(await investigate.run(event));
  expect((await read()).runtime?.jobs).toHaveLength(1);
  await decide("off");
  await expect(investigate.run(event)).rejects.toThrow("approved");
});

it("keeps zero distinct from unavailable traffic and blocks denied or changed origins", async () => {
  await git("remote", "add", "origin", "https://github.com/example/project.git");
  vi.stubEnv("OPS_MCP_TOKEN", randomUUID());
  const api = vi.fn(async (_url: string, init: RequestInit) => {
    const { id, params } = JSON.parse(String(init.body));
    const path = params.arguments.path;
    if (path.endsWith("/views")) return new Response(null, { status: 403 });
    const payload = path.endsWith("/clones")
      ? { count: 19, uniques: 10, clones: [] }
      : {
          full_name: "example/project",
          visibility: "public",
          stargazers_count: 0,
          forks_count: 0,
          topics: [],
          homepage: null,
        };
    return Response.json({
      id,
      jsonrpc: "2.0",
      result: { content: [{ type: "text", text: JSON.stringify(payload) }] },
    });
  });
  vi.stubGlobal("fetch", api);
  const scan = { action: "scan", repos: "first", signals: "github" };
  expect(await investigate.run(scan)).toMatchObject([
    {
      stars: 0,
      topics: 0,
      homepage: false,
      views: null,
      clones: { unique: 10 },
      opportunities: expect.arrayContaining([expect.stringContaining("LinkedIn")]),
    },
  ]);
  expect(api).toHaveBeenCalledTimes(3);
  const { id } = await request({
    ...spec,
    op: "investigation",
    signals: "github",
    schedule: "once",
  });
  await git("remote", "set-url", "origin", "https://github.com/example/changed.git");
  await expect(confirm(id, digest(await preview(id)), key)).rejects.toThrow();
  await edit((s) => {
    policy(s).externalResearch = false;
  });
  await expect(investigate.run(scan)).rejects.toThrow("denied");
  expect(api).toHaveBeenCalledTimes(3);
});

it("carries purpose and all active charters through independent collection and follow-up", async () => {
  vi.stubEnv("EVP_MODEL", "fixture");
  vi.stubEnv("EVP_ADAPTER", "ollama");
  const prompts = new Set<string>();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      const msgs = JSON.parse(String(init.body)).messages;
      const input = JSON.parse(msgs[1].content);
      if (input.history) {
        expect(input.project.purposes).toEqual(["open-source"]);
        expect(input.positions).toBeUndefined();
        prompts.add(msgs[0].content);
      }
      if (input.original) expect(input.proposals).toHaveLength(defaultSeats.length);
      const answer = input.history
        ? JSON.stringify(
            input.history.length === 1
              ? { action: "read", repo: "first", path: "README.md" }
              : {
                  action: "submit",
                  tasks: [
                    {
                      deliverable: "Prepare a walkthrough",
                      criteria: "Include first steps",
                      priority: 1,
                      days: 2,
                    },
                  ],
                  text: finding,
                },
          )
        : input.original
          ? JSON.stringify({ text: revision, tasks: input.original.tasks })
          : input.target
            ? "How can users detect a stale walkthrough?"
            : input.challenge
              ? "Review adoption"
              : "Challenge";
      return Response.json({ message: { content: answer } });
    }),
  );
  const fields = { repos: "first", brief: "Improve our app", purpose: "open-source" };
  const { id } = await request({ ...fields, op: "investigation", schedule: "once" });
  await confirm(id, digest(await preview(id)), key);
  await tick("worker");
  expect(prompts.size).toBe(defaultSeats.length);
  expect([...prompts].some((p) => p.includes("EVP Marketing") && p.includes("LinkedIn"))).toBe(
    true,
  );
  const minutes = office(await read()).meetings[0];
  expect(minutes?.positions).toHaveLength(defaultSeats.length);
  expect(minutes?.original?.[0]?.text).toBe(finding);
  expect(minutes?.challenges).toHaveLength(defaultSeats.length);
  expect(minutes?.positions[0]?.text).toBe(revision);
  expect((await read()).actions).toHaveLength(defaultSeats.length);
  expect(await tools.plenum_status?.run({ seat: "Marketing" })).toMatchObject([
    { decision: "Review adoption" },
  ]);
  expect(await investigate.run({ ...fields, action: "open" })).toMatchObject({
    project: { full: true, previous: { summary: "Review adoption" } },
  });
}, 30000);

it("requires distinct options, peer quorum and cited revisions before a full decision", async () => {
  const run = investigate.run;
  await edit((s) => {
    s.departments = ["Engineering", "Product"];
  });
  const { id } = (await run({ action: "open", repos: "first", brief: "Improve onboarding" })) as {
    id: string;
  };
  const fields = { id, seat: "Product", tasks: "[]", action: "submit", text: finding };
  for (const seat of ["Product", "Engineering"])
    await run({ id, seat, action: "read", repo: "first", path: "README.md" });
  await expect(
    run({
      ...fields,
      text: finding.replace("Run a live workshop", "Publish a minimal walkthrough"),
    }),
  ).rejects.toThrow("distinct");
  await run(fields);
  const challenge = {
    id,
    action: "challenge",
    seat: "Product",
    text: "How do users detect stale instructions?",
  };
  await expect(run(challenge)).rejects.toThrow();
  await run({ ...fields, seat: "Engineering" });
  const close = { id, action: "close", summary: "Test it", review: "Challenge" };
  await expect(run(close)).rejects.toThrow("revisions");
  await run(challenge);
  await expect(run(challenge)).rejects.toThrow();
  const revise = { ...fields, action: "revise", text: revision };
  await expect(run(revise)).rejects.toThrow();
  await run({ ...challenge, seat: "Engineering" });
  await expect(run({ ...revise, text: revision.replace(":1]", ":200]") })).rejects.toThrow("Cite");
  await expect(run({ ...revise, text: finding })).rejects.toThrow("Response");
  await run(revise);
  await expect(run(revise)).rejects.toThrow();
  await run({ ...revise, seat: "Engineering" });
  await run(close);
  expect(office(await read()).meetings[0]?.positions[0]?.text).toBe(revision);
});

const tracked = JSON.stringify({
  choices: ["guide", "workshop"],
  metric: "Independent repeats",
  target: 2,
  direction: "at-least",
  days: 14,
  risk: "routine",
});
it("seals exchanges, routes convergence and measures only director-confirmed outcomes", async () => {
  const run = investigate.run;
  const { id } = (await run({
    action: "open",
    brief: "Decide",
    repos: "first",
    seats: spec.seats,
    decision: tracked,
  })) as { id: string };
  const base = {
    id,
    text: finding,
    choice: "guide",
    concern: "clear",
    tasks: "[]",
    seat: "Product",
  };
  const close = {
    id,
    action: "close",
    summary: "Use guide",
    review: "Considered risk",
    selected: "guide",
  };
  for (const seat of ["Product", "Engineering"]) {
    await run({ id, seat, action: "read", repo: "first", path: "README.md" });
    await run({
      ...base,
      seat,
      action: "submit",
      choice: seat === "Product" ? "guide" : "workshop",
    });
  }
  await expect(run(close)).rejects.toThrow("exchanges");
  const after = { ...base, action: "reconsider" };
  await expect(run({ ...after, choice: "fake" })).rejects.toThrow("listed");
  await run(after);
  await expect(run(after)).rejects.toThrow("duplicate");
  expect(await run({ action: "route", id })).not.toHaveProperty("exchange");
  await run({ ...after, seat: "Engineering" });
  expect(await run({ action: "route", id })).toMatchObject({ next: "close", reasons: [] });
  await expect(run({ ...base, action: "challenge" })).rejects.toThrow();
  await expect(run({ ...close, selected: "invalid" })).rejects.toThrow("listed");
  await run(close);
  const report = async () => tools.plenum_quality?.run({ id });
  expect(await tools.plenum_quality?.run({})).not.toHaveProperty("paper");
  expect(await report()).toMatchObject({
    paper: expect.stringContaining("No measurement is available"),
  });
  expect(await report()).toMatchObject({
    measured: 0,
    items: [{ initial: { guide: 1, workshop: 1 }, exchange: { guide: 2 }, status: "pending" }],
  });
  const ticket = await request({
    op: "outcome",
    id,
    result: "Verified repeats",
    value: "2",
    evidence: "Study record",
  });
  expect(await report()).toMatchObject({ measured: 0 });
  await confirm(ticket.id, digest(await preview(ticket.id)), key);
  expect(await report()).toMatchObject({
    measured: 1,
    met: 1,
    items: [{ status: "met" }],
    paper: expect.stringContaining("result met the registered target"),
  });
  expect(await report()).toMatchObject({ paper: expect.not.stringContaining("Study record") });
});
it("executes a tracked scheduled investigation with escalation and named peer replies", async () => {
  vi.stubEnv("EVP_MODEL", "fixture");
  vi.stubEnv("EVP_ADAPTER", "ollama");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      const msgs = JSON.parse(String(init.body)).messages;
      const x = JSON.parse(msgs[1].content);
      const report = { text: finding, choice: "guide", concern: "clear", tasks: [] };
      const result = x.history
        ? x.history.length === 1
          ? { action: "read", repo: "first", path: "README.md" }
          : { ...report, action: "submit" }
        : x.final
          ? { selected: "guide", summary: "Review with director" }
          : x.target
            ? "How will the walkthrough remain accurate?"
            : x.peer
              ? { ...report, text: revision }
              : { ...report, concern: "uncertain" };
      return Response.json({
        message: { content: typeof result === "string" ? result : JSON.stringify(result) },
      });
    }),
  );
  const ticket = await request({
    op: "investigation",
    schedule: "once",
    seats: spec.seats,
    brief: "Prioritize",
    repos: "first",
    decision: tracked,
  });
  await confirm(ticket.id, digest(await preview(ticket.id)), key);
  await tick("worker");
  const m = office(await read()).meetings[0];
  expect(m?.quality).toMatchObject({ selected: "guide", director: [] });
  expect(m?.quality?.reasons).toHaveLength(2);
  expect(m?.challenges?.[0]).toMatchObject({ name: "Engineering", target: "Product" });
  expect(m?.positions[0]?.text).toBe(revision);
}, 30000);

it.each(["clear", "split", "material", "block"])(
  "routes %s meetings using sealed reports",
  async (condition) => {
    const spec = specification(
      condition === "material" ? tracked.replace("routine", "material") : tracked,
    );
    let objections = 0;
    const outcome = await deliberate(
      "independent",
      "Prioritize",
      async (name, _prompt, brief) => {
        const x = JSON.parse(brief);
        if (x.target) {
          objections++;
          return { model: "fixture", text: "How will the walkthrough remain accurate?" };
        }
        if (x.original && !x.peer) expect(x.original).toHaveLength(2);
        const answer = x.final
          ? { selected: "guide", summary: "Pilot" }
          : {
              text: x.peer ? revision : finding,
              tasks: [],
              choice:
                condition === "split" && x.original && !x.peer && name === "Product"
                  ? "workshop"
                  : "guide",
              concern: condition === "block" && !x.original ? "block" : "clear",
            };
        return { model: "fixture", text: JSON.stringify(answer) };
      },
      async () => true,
      ["Engineering", "Product"],
      "Operations",
      false,
      spec,
    );
    expect(objections).toBe(condition === "clear" ? 0 : 2);
    if (!("quality" in outcome)) throw Error("Missing quality record");
    expect(Boolean(outcome.quality.director.length)).toBe(
      ["material", "block"].includes(condition),
    );
  },
);
