import { setTimeout as delay } from "node:timers/promises";
import { read } from "./ledger.ts";
import { convene, due, office } from "./meet.ts";

for (;;) {
  try {
    if (due(office(await read()), new Date()))
      await convene(
        "Review commitments, changes, blockers and next steps with owners. Flag matters for the board.",
        "independent",
        true,
      );
  } catch {
    console.error(new Date().toISOString(), "[ERROR] plenum: scheduled check failed");
    if (process.argv.includes("--once")) process.exitCode = 1;
  }
  if (process.argv.includes("--once")) break;
  await delay(60000);
}
