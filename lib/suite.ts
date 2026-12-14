import { type ChildProcess, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { emitKeypressEvents } from "node:readline";

async function promptKey() {
  if (!process.stdin.isTTY)
    throw Error("Set EVP_DIRECTOR_KEY or start the suite in an interactive terminal");
  process.stdout.write("Director key (at least 16 characters, hidden, reuse on restart): ");
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  return new Promise<string>((done) => {
    let value = "";
    function press(str: string, k: { name: string; ctrl: boolean }) {
      if (k.ctrl && k.name === "c") process.exit(130);
      if (k.name === "return") {
        process.stdin.off("keypress", press);
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write("\n");
        done(value.trim());
      } else if (k.name === "backspace") value = value.slice(0, -1);
      else if (str && !k.ctrl && str.length === 1) value += str;
    }
    process.stdin.on("keypress", press);
  });
}
const key = process.env.EVP_DIRECTOR_KEY ?? (await promptKey());
if (key.length < 16 || key.length > 200 || key !== key.trim())
  throw Error("Use 16 to 200 characters without outer whitespace");
const children: ChildProcess[] = [];
const dirs = [resolve("."), resolve("../agora")];
for (const cwd of dirs) await access(resolve(cwd, ".next/BUILD_ID"));
function stop() {
  for (const child of children) if (!child.killed) child.kill();
}
for (const [i, cwd] of dirs.entries()) {
  children.push(
    spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(4310 + i)],
      {
        cwd,
        stdio: "inherit",
        env: {
          ...process.env,
          EVP_DIRECTOR_KEY: i ? "" : key,
          AGORA_VERIFIER: i
            ? createHash("sha256").update(`agora-director:${key}`).digest("hex")
            : "",
        },
      },
    ),
  );
}
children.push(
  spawn(process.execPath, ["lib/worker.ts"], {
    stdio: "inherit",
    env: { ...process.env, EVP_DIRECTOR_KEY: "" },
  }),
);
for (const p of children)
  p.on("exit", (code) => {
    if (code) process.exitCode = code;
    stop();
  });
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
