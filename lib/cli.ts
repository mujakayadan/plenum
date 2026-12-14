import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { confirm, preview } from "./control.ts";
import { digest, org, root } from "./ledger.ts";
import { tools } from "./tools.ts";
import { promptKey } from "./unlock.ts";

const [command = "status", ...args] = process.argv.slice(2);
const verifier = join(root(), "director.json");
const print = (v: unknown) => process.stdout.write(`${JSON.stringify(v, null, 2)}\n`);
async function run() {
  if (command === "init") {
    const key = process.env.EVP_DIRECTOR_KEY ?? (await promptKey());
    if (key.length < 16 || key.length > 200) throw Error("Use 16–200 characters");
    const salt = randomBytes(16).toString("hex");
    await mkdir(root(), { recursive: true, mode: 0o700 });
    await writeFile(
      verifier,
      JSON.stringify({ salt, hash: scryptSync(key, salt, 32).toString("hex") }),
      { mode: 0o600, flag: "wx" },
    );
    return { organization: org(), initialized: true };
  }
  if (command === "confirm" || command === "decline") {
    const id = args[0] ?? "",
      p = await preview(id);
    print({ organization: org(), decision: command, ...p });
    if (p.fields.op === "hosted")
      print(
        "Sends meeting brief, preferences, department context, relevant financial totals and positions to Codex. Hosted usage may apply.",
      );
    if (p.fields.op === "research") print("The query is sent to external literature indexes.");
    const { salt, hash } = JSON.parse(await readFile(verifier, "utf8"));
    const key = await promptKey();
    if (!timingSafeEqual(scryptSync(key, salt, 32), Buffer.from(hash, "hex")))
      throw Error("Director authorization required");
    process.env.EVP_DIRECTOR_KEY = key;
    try {
      await confirm(id, digest(p), key, command === "decline");
    } finally {
      delete process.env.EVP_DIRECTOR_KEY;
    }
    return { id, decision: command };
  }
  const task = tools[`plenum_${command}`];
  if (!task)
    throw Error(
      "Choose status, cabinet, meet, assign, report, review, hr, init, confirm or decline",
    );
  const fields: Record<string, string> = {};
  for (const arg of args) {
    const i = arg.indexOf("="),
      k = arg.slice(0, i);
    if (i < 1 || !Object.hasOwn(task.fields, k)) throw Error("Use declared key=value fields only");
    fields[k] = arg.slice(i + 1);
  }
  return task.run(fields);
}
try {
  print(await run());
} catch (e) {
  console.error(e instanceof Error ? e.message : "Action failed");
  process.exitCode = 1;
}
