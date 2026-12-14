import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { signal } from "./monitor.ts";
import { heartbeat, tick } from "./runtime.ts";

const worker = randomUUID();
const pulse = setInterval(() => {
  void heartbeat().catch(() =>
    console.error(new Date().toISOString(), "[ERROR] runtime: heartbeat unavailable"),
  );
}, 15000);
let stopped = false;
let started = false;
let revision = -1,
  next = 0;
for (const event of ["SIGINT", "SIGTERM"] as const)
  process.once(event, () => {
    stopped = true;
  });
do {
  try {
    if (!started) {
      await heartbeat();
      started = true;
    }
    const state = await signal();
    if (state.revision !== revision || Date.now() >= next) {
      await tick(worker);
      revision = state.revision;
      next = Date.now() + 10000;
    }
  } catch {
    console.error(new Date().toISOString(), "[ERROR] runtime: check failed");
    if (process.argv.includes("--once")) process.exitCode = 1;
  }
  if (stopped || process.argv.includes("--once")) break;
  await delay(2000);
} while (!stopped);

clearInterval(pulse);
