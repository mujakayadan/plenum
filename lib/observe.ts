import { spawn } from "node:child_process";

const env = { ...process.env, EVP_DIRECTOR_KEY: "" };
const children = [
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "4310"],
  ["lib/worker.ts"],
].map((args) => spawn(process.execPath, args, { env, stdio: "inherit", windowsHide: true }));
function stop() {
  for (const child of children) if (!child.killed) child.kill();
}
for (const child of children) child.once("exit", stop);
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
