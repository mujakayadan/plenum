import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = await mkdtemp(join(tmpdir(), "plenum-bundle-"));
const runtime = [
  "inquiry-worker",
  "investigation",
  "initiative",
  "judgment",
  "tasks",
  "swarm",
  "visibility",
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
          `litemcp compile $env:EVP_SOURCE --to ${harness} --runtime copy --out build/${harness};exit $LASTEXITCODE`,
        ],
        { env: { ...process.env, EVP_SOURCE: folder }, stdio: "inherit" },
      );
    else
      execFileSync(
        "litemcp",
        ["compile", folder, "--to", harness, "--runtime", "copy", "--out", out],
        {
          stdio: "inherit",
        },
      );
    await cp(join(folder, "lib"), join(out, "lib"), { recursive: true });
    await cp("node_modules/postgres", join(out, "node_modules", "postgres"), {
      recursive: true,
      dereference: true,
    });
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
