import { org, read } from "./ledger.ts";
import { convene, office } from "./meet.ts";
import { roles } from "./roles.ts";

const [cmd = "status", mode, ...topic] = process.argv.slice(2);
if (cmd === "convene" && mode && topic.length && topic.join(" ").length <= 1800)
  await convene(topic.join(" "), mode);
else if (cmd === "roles") process.stdout.write(`${JSON.stringify(roles, null, 2)}\n`);
else if (cmd !== "status") {
  console.error(
    new Date().toISOString(),
    "[ERROR] evp: use status | roles | convene simulation|independent|adversarial <brief>",
  );
  process.exitCode = 1;
}
if (!process.exitCode && cmd !== "roles") {
  const s = await read();
  process.stdout.write(
    `${JSON.stringify(
      {
        organization: org(),
        latest: office(s).meetings[0],
        pending: s.requests.filter((q) => q.status === "pending").length,
      },
      null,
      2,
    )}\n`,
  );
}
