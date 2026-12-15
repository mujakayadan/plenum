import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const folder = await mkdtemp(join(tmpdir(), "plenum-bundle-"));
const runtime = [
  "inquiry-worker",
  "investigation",
  "evidence",
  "board",
  "runtime",
  "policy",
  "store",
  "database",
  "mcp",
  "rpc",
  "tools",
  "discover",
  "roles",
  "meet",
  "finance",
  "control",
  "ledger",
  "codex",
  "dispatch",
  "gate",
  "operations",
  "research",
];
try {
  await cp("plugins/plenum", folder, { recursive: true });
  await mkdir(join(folder, "lib"), { recursive: true });
  for (const module of runtime)
    await copyFile(`lib/${module}.ts`, join(folder, "lib", `${module}.ts`));
  for (const harness of [
    "codex",
    "claude-code",
    "cursor",
    "antigravity",
    "gemini-cli",
    "opencode",
    "copilot",
  ]) {
    const out = join("build", harness);
    if (process.platform === "win32")
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `litemcp compile $env:EVP_SOURCE --to ${harness} --out build/${harness};exit $LASTEXITCODE`,
        ],
        { env: { ...process.env, EVP_SOURCE: folder }, stdio: "inherit" },
      );
    else
      execFileSync("litemcp", ["compile", folder, "--to", harness, "--out", out], {
        stdio: "inherit",
      });
    if (harness === "antigravity") {
      const path = join(out, "mcp_config.json");
      const config = JSON.parse(await readFile(path, "utf8"));
      config.mcpServers.plenum.args = [resolve(out, "lib", "mcp.ts")];
      await writeFile(path, `${JSON.stringify(config, null, 2)}\n`);
    }
    await cp(join(folder, "lib"), join(out, "lib"), { recursive: true });
    await cp("node_modules/postgres", join(out, "node_modules", "postgres"), {
      recursive: true,
      dereference: true,
    });
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
