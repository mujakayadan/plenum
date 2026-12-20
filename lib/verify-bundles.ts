import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { harnessEnv } from "./codex.ts";

const hosts = {
  codex: ".mcp.json",
  "claude-code": ".mcp.json",
  cursor: "mcp.json",
  antigravity: "mcp_config.json",
  "gemini-cli": "gemini-extension.json",
  opencode: "opencode.json",
  copilot: ".vscode/mcp.json",
};
const home = await mkdtemp(join(tmpdir(), "plenum-packages-"));
const env = { ...harnessEnv(), EVP_HOME: home, EVP_ORG: "probe" };
try {
  const dir = join(home, "probe");
  await mkdir(dir);
  await writeFile(join(dir, "repositories.json"), JSON.stringify({ pilot: process.cwd() }));
  const seats = [
    "Product",
    "Engineering",
    "Security",
    "Finance",
    "Operations",
    "Marketing",
    "Sales",
  ];
  let id = "";
  for (const [index, [host, file]] of Object.entries(hosts).entries()) {
    const expanded = process.argv.includes("--expanded");
    const path = resolve("build", expanded ? "expanded" : "core", host);
    if (host === "codex") {
      const skills = await readdir(join(path, "skills"));
      assert.ok(skills.includes("plenum-core"));
      assert.equal(skills.filter((name) => name.startsWith("evp-")).length, expanded ? 15 : 0);
      const config = await readdir(join(path, ".codex"));
      assert.equal(config.includes("agents"), expanded);
    }
    const config = JSON.parse(await readFile(join(path, file), "utf8"));
    const entry = (config.mcpServers ?? config.servers ?? config.mcp).plenum;
    const cmd = Array.isArray(entry.command) ? entry.command : [entry.command, ...entry.args];
    assert.deepEqual(cmd, ["node", join(path, "lib", "mcp.ts")]);
    const seat = seats[index];
    assert.ok(seat);
    function rpc(action: string, args: Record<string, string> = {}) {
      const input = `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "plenum_investigate", arguments: { action, id, seat, ...args } } })}\n`;
      const res = JSON.parse(
        execFileSync(process.execPath, [cmd[1]], {
          env,
          cwd: home,
          input,
          encoding: "utf8",
          windowsHide: true,
          timeout: 15000,
        }),
      );
      assert.ok(res.result && !res.result.isError, `${host} failed ${action}`);
      return JSON.parse(res.result.content[0].text);
    }
    const plan = rpc("open", {
      repos: "pilot",
      brief: "Improve a free app",
      stage: "improve",
      purpose: "open-source",
    });
    assert.ok(plan.project.full);
    assert.ok(
      plan.assignments.some(
        (a: { name: string; inquiry: string }) =>
          a.name === "Marketing" && a.inquiry.includes("LinkedIn"),
      ),
    );
    if (!id)
      id = rpc("open", {
        repos: "pilot",
        brief: "Bundle interoperability fixture",
        seats: seats.join(","),
      }).id;
    const list = rpc("list", { repo: "pilot", filter: "README.md" });
    assert.ok(list.files.includes("README.md"));
    const result = rpc("read", { repo: "pilot", path: "README.md" });
    assert.equal(result.commit, list.commit);
    const sealed = rpc("submit", { tasks: "[]", text: "Package fixture [pilot:README.md:1]" });
    assert.equal(sealed.stage, index === seats.length - 1 ? "revealed" : "collecting");
    if (index === seats.length - 1) {
      assert.equal(rpc("reveal").length, seats.length);
      assert.equal(
        rpc("close", { review: "Fixture challenge", summary: "Fixture synthesis" }).stage,
        "complete",
      );
    }
    process.stdout.write(`${host} stdio evidence verified\n`);
  }
} finally {
  await rm(home, { recursive: true, force: true });
}
