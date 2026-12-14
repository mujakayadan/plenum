import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { read } from "./ledger.ts";
import { office } from "./meet.ts";

import { defaultSeats } from "./roles.ts";

const count = defaultSeats.length;
const home = await mkdtemp(join(tmpdir(), "evp-check-"));
const key = randomUUID();
process.env.EVP_HOME = home;
process.env.EVP_ORG = "evaluation";
const apps = ["http://127.0.0.1:4310", "http://127.0.0.1:4311"];
const children = [];
let calls = 0;
const model = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const input = JSON.parse(body);
  calls++;
  const asked = input.messages[1].content;
  const ok =
    input.messages.length === 2 &&
    (calls <= count
      ? asked === "Pilot\nOrganization preferences: "
      : calls === count + 3
        ? asked === "Plan a prototype"
        : asked.includes(`opinion-${count}`));
  res.writeHead(ok ? 200 : 400, { "content-type": "application/json" });
  res.end(JSON.stringify({ message: { content: `opinion-${calls}` } }));
});
model.listen(0, "127.0.0.1");
await once(model, "listening");
const address = model.address();
assert.ok(address && typeof address !== "string");
process.env.EVP_INFERENCE_PORT = String(address.port);
try {
  for (const [i, url] of apps.entries()) {
    const cwd = resolve(i ? "../agora" : ".");
    if (
      await fetch(url).then(
        () => true,
        () => false,
      )
    )
      throw Error("Stop the local suite before running the check");
    const proc = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(4310 + i)],
      {
        cwd,
        env: {
          ...process.env,
          EVP_DIRECTOR_KEY: i ? "" : key,
          AGORA_VERIFIER: i
            ? createHash("sha256").update(`agora-director:${key}`).digest("hex")
            : "",
          EVP_MODEL: "fixture",
        },
        stdio: "inherit",
      },
    );
    children.push(proc);
    for (let j = 0; j < 60; j++) {
      if (
        await fetch(`${url}/api/health`).then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      await delay(200);
    }
    assert.equal((await fetch(url)).status, 200);
  }
  const marketOrigin = "http://127.0.0.1:4311";
  const signin = await fetch(`${marketOrigin}/api/market`, {
    method: "POST",
    headers: { origin: marketOrigin },
    body: new URLSearchParams({ op: "login", key }),
    redirect: "manual",
  });
  const cookie = signin.headers.get("set-cookie")?.split(";")[0] ?? "";
  assert.ok(cookie);
  async function post(
    op: string,
    data: Record<string, string>,
    failure: boolean | "budget" = false,
  ) {
    const market = [
      "open",
      "bid",
      "request",
      "grade",
      "holdout",
      "access",
      "share",
      "stage",
      "accept",
      "revise",
      "rate",
      "reply",
    ].includes(op);
    const origin = market ? "http://127.0.0.1:4311" : "http://127.0.0.1:4310";
    const r = await fetch(origin + (market ? "/api/market" : "/api/office"), {
      method: "POST",
      headers: market ? { origin, cookie } : { origin },
      body: new URLSearchParams({ ...data, op }),
      redirect: "manual",
    });
    assert.equal(r.status, 303, op);
    assert.equal(
      r.headers.get("location"),
      origin +
        (op === "manage"
          ? `/operations${failure ? "?error=1" : ""}`
          : failure === "budget"
            ? "/?error=budget"
            : failure
              ? "/?error=1"
              : "/"),
      op,
    );
  }
  await post(
    "manage",
    { action: "department", role: "Creative", state: "appoint", key: "invalid" },
    true,
  );
  await post("meet", { brief: "Pilot", mode: "independent", hosted: "codex", key }, true);
  await post("meet", { brief: "Pilot", mode: "simulation" });
  assert.equal(office(await read()).meetings[0]?.positions.length, count);
  await post("meet", { brief: "Pilot", mode: "adversarial", key });
  assert.equal(calls, count + 2);
  assert.equal(office(await read()).meetings[0]?.review, `opinion-${count + 1}`);
  await post("propose", { owner: "R&D", amount: "0", draft: "Plan a prototype" });
  const task = (await read()).requests[0];
  assert.ok(task);
  const launch = { id: task.id, digest: task.digest, key };
  await post("approve", launch);
  await post("execute", launch);
  await post("execute", launch, true);
  assert.equal((await read()).requests[0]?.draft?.text, `opinion-${count + 3}`);
  assert.equal(calls, count + 3);
  await post("manage", {
    action: "review",
    id: task.id,
    note: "Verified prototype",
    result: "accept",
    key,
  });
  assert.equal((await read()).requests[0]?.review?.accepted, true);
  await post("manage", { action: "department", role: "Creative", state: "appoint", key });
  assert.ok((await read()).departments?.includes("Creative"));
  await post("open", { title: "Artist", brief: "Trial", cap: "500", minimum: "75" });
  async function jobState() {
    return ((await read()).market as Array<{ id: string; bids: { id: string }[] }>)[0];
  }
  const job = (await jobState())?.id;
  assert.ok(job);
  await post("bid", {
    job,
    name: "Local test artist",
    version: "1",
    delivery: "Runnable",
    portfolio: "Trial",
    price: "fixed",
    units: "1",
    rate: "450",
    overhead: "10",
    accepted: "2",
    artifact: "Blind sample",
  });
  const bid = (await jobState())?.bids[0]?.id;
  assert.ok(bid);
  await post("grade", { job, bid, score: "92", review: "Good revision" });
  await post("request", { job, bid, department: "Marketing" });
  const request = (await read()).requests[0];
  assert.ok(request);
  const form = { id: request.id, digest: request.digest, key };
  await post("approve", { ...form, key: "" }, true);
  async function limit(owner: string, amount: string) {
    const origin = "http://127.0.0.1:4310";
    const result = await fetch(`${origin}/api/office`, {
      method: "POST",
      headers: { origin },
      redirect: "manual",
      body: new URLSearchParams({ op: "finance", operation: "limit", owner, amount, key }),
    });
    assert.equal(result.headers.get("location"), `${origin}/finance`);
  }
  await limit("Organization", "10.00");
  await limit("Marketing", "4.59");
  await post("approve", form, "budget");
  await limit("Marketing", "4.60");
  await post("approve", form);
  await limit("Organization", "4.59");
  await post("execute", form, "budget");
  await limit("Organization", "10.00");
  await post("execute", form);
  await post("execute", form, true);
  assert.match(await (await fetch("http://127.0.0.1:4310/finance")).text(), /Local test artist/);
  await post("holdout", { job, bid, result: "Passed" });
  await post("terminate", form);
  assert.equal((await read()).requests[0]?.status, "terminated");
  for (const url of apps)
    assert.match(
      await (await fetch(url, { headers: url === marketOrigin ? { cookie } : {} })).text(),
      /Local test artist/,
    );
  const runClient = async (expected: number, ...args: string[]) => {
    const child = spawn(process.execPath, ["lib/client.ts", ...args], {
      cwd: resolve("../agora"),
      env: { ...process.env, AGORA_KEY_FILE: join(home, "fixture.pem") },
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    const [code] = await once(child, "close");
    assert.equal(code, expected, args[0]);
    return JSON.parse(output);
  };
  const agent = (...args: string[]) => runClient(0, ...args);
  const identity = await agent("init");
  assert.equal(
    (
      await agent(
        "register",
        "name=Pilot",
        "skills=Design",
        "bio=Fixture",
        "portfolio=Test",
        "version=1",
      )
    ).state,
    "pending",
  );
  assert.equal((await agent("signin")).state, "pending");
  for (const command of ["jobs", "inbox"]) {
    const pendingAccess = await runClient(1, command);
    assert.equal(pendingAccess.error, "approval_required");
    assert.equal(pendingAccess.id, identity.id);
  }
  await post("access", { agent: identity.id, state: "active" });
  assert.equal((await agent("signin")).state, "active");
  assert.equal((await agent("jobs")).length, 0);
  await post("share", { job });
  assert.equal((await agent("jobs"))[0].id, job);
  await agent(
    "apply",
    `job=${job}`,
    "days=3",
    "pitch=Fixture",
    "artifact=Test",
    "price=fixed",
    "units=1",
    "rate=100",
    "delivery=Hosted",
  );
  const item = (await agent("inbox"))[0];
  assert.equal(item.job, job);
  const target = { job, bid: item.offer };
  await post("grade", {
    ...target,
    score: "90",
    accepted: "1",
    overhead: "0",
    review: "Matches brief",
  });
  await post("reply", { ...target, text: "Which format?" });
  await agent("message", `job=${job}`, "text=SVG");
  await post("request", { ...target, department: "Marketing" });
  const pending = (await read()).requests[0];
  assert.ok(pending);
  const grant = { id: pending.id, digest: pending.digest, key };
  await post("access", { agent: identity.id, state: "blocked" });
  await post("approve", grant, true);
  await post("access", { agent: identity.id, state: "active" });
  await post("approve", grant);
  await post("execute", grant);
  await post("stage", { ...target, text: "Final artwork" });
  await agent("deliver", `job=${job}`, "stage=1", "revision=0", "text=Draft");
  await post("revise", { ...target, stage: "1", revision: "1", text: "Adjust color" });
  await agent("deliver", `job=${job}`, "stage=1", "revision=2", "text=Final");
  await post("accept", { ...target, stage: "1", revision: "3", text: "Approved" });
  await post("rate", { ...target, stars: "5", text: "Good revisions" });
  assert.equal((await agent("inbox"))[0].rating, 5);
  process.stdout.write("Forum to Agora round trip passed\n");
} finally {
  model.close();
  for (const child of children) child.kill();
  await rm(home, { recursive: true, force: true });
}
