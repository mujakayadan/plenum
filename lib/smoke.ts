import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { assignment, confirm, preview, request } from "./control.ts";
import { digest, read } from "./ledger.ts";
import { convene, office } from "./meet.ts";
import { defaultSeats } from "./roles.ts";

delete process.env.PLENUM_DATABASE_URL;
const home = await mkdtemp(join(tmpdir(), "workspace-check-"));
const key = randomUUID();
process.env.EVP_ORG = "evaluation";

process.env.EVP_ADAPTER = "ollama";
const count = defaultSeats.length,
  port = 4310;
process.env.EVP_DIRECTOR_KEY = key;
process.env.EVP_HOME = home;
process.env.EVP_MODEL = "fixture";
let calls = 0;
const model = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const input = JSON.parse(body);
  calls++;
  const asked = input.messages[1].content;

  const first = calls <= count;
  const reviewer = calls > count + 1 && calls <= 2 * count + 1;
  const revision = calls > 2 * count + 1 && calls <= 3 * count + 1;
  const ok =
    input.messages.length === 2 &&
    (first
      ? asked === "Pilot\nOrganization preferences: "
      : reviewer
        ? Boolean(JSON.parse(asked).target)
        : revision
          ? Boolean(JSON.parse(asked).peer)
          : calls === 3 * count + 3
            ? asked === "Plan a prototype"
            : asked.includes(`opinion-${count}`));
  const text =
    first || revision
      ? JSON.stringify({
          text: [
            `Need: Evaluate opinion-${first ? calls : JSON.parse(asked).original.text.match(/opinion-(\d+)/)[1]}`,
            "Difference: Independent review across projects",
            "A: Compare against manual review",
            "B: Evaluate the reports in isolation",
            "C: Commission another field study",
            "Decision: Manual review offers an immediate baseline",
            "Risk: Independent reviewers may disagree",
            "Test: Stop for any missing evidence in 24 hours",
            ...(revision ? ["Response: Record dissent before deciding"] : []),
          ].join("\n"),
          tasks: [],
        })
      : reviewer
        ? "What if the comparison lacks a control group?"
        : `opinion-${calls}`;
  res.writeHead(ok ? 200 : 400, { "content-type": "application/json" });
  res.end(JSON.stringify({ message: { content: text } }));
});
model.listen(0, "127.0.0.1");
await once(model, "listening");
const address = model.address();
assert.ok(address && typeof address !== "string");
process.env.EVP_INFERENCE_PORT = String(address.port);

const url = `http://127.0.0.1:${port}`;
if (
  await fetch(url).then(
    () => true,
    () => false,
  )
)
  throw Error("Stop the local app before running this check");
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
  { env: { ...process.env, EVP_DIRECTOR_KEY: "" }, stdio: "inherit" },
);
try {
  for (let i = 0; i < 60; i++) {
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

  assert.equal((await fetch(`${url}/api/office`, { method: "POST" })).status, 404);
  assert.equal((await fetch(`${url}/api/ready`)).status, 503);
  const { heartbeat } = await import("./runtime.ts");
  await heartbeat();
  assert.equal((await fetch(`${url}/api/ready`)).status, 200);
  const stream = await fetch(`${url}/api/events`);
  const reader = stream.body?.getReader();
  assert.match(new TextDecoder().decode((await reader?.read())?.value), /data: \[\d+,true\]/);
  await reader?.cancel();
  await convene("Pilot", "adversarial");
  assert.equal(office(await read()).meetings[0]?.review, `opinion-${count + 1}`);
  const id = await assignment({ owner: "R&D", amount: "0", draft: "Plan a prototype" });
  const q = (await read()).requests[0];
  assert.ok(q);
  for (const op of ["approve", "execute"]) {
    const ticket = await request({ op, id, digest: q.digest });
    const check = digest(await preview(ticket.id));
    await confirm(ticket.id, check, key);
    await assert.rejects(confirm(ticket.id, check, key));
  }
  assert.equal((await read()).requests[0]?.draft?.state, "ready");
  for (const path of ["/", "/finance", "/operations", "/runtime"]) {
    const res = await fetch(url + path);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.doesNotMatch(html, /<form\b/);
  }
  process.stdout.write("Plenum standalone passed\n");
} finally {
  model.close();
  child.kill();
  await once(child, "close");
  await rm(home, { recursive: true, force: true });
}
