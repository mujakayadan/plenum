import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { confirm, preview } from "./control.ts";
import { backend, transaction } from "./database.ts";
import { digest, org, read, root } from "./ledger.ts";
import { endorse, keygen, permit } from "./policy.ts";
import { actor, backup, integrity, migrate, restore } from "./store.ts";
import { taskList } from "./tasks.ts";
import { tools } from "./tools.ts";
import { promptKey } from "./unlock.ts";

const [command = "status", ...args] = process.argv.slice(2);
const verifier = join(root(), "director.json");
const print = (v: unknown) => process.stdout.write(`${JSON.stringify(v, null, 2)}\n`);
async function verifyDirector() {
  const { salt, hash } = JSON.parse(
    backend() === "postgres"
      ? await transaction(root(), false, async (run) =>
          String(
            (await run("SELECT verifier FROM plenum_authority WHERE org=$1", org()))[0]?.verifier,
          ),
        )
      : await readFile(verifier, "utf8"),
  );
  const key = await promptKey();
  if (!timingSafeEqual(scryptSync(key, salt, 32), Buffer.from(hash, "hex")))
    throw Error("Director authorization required");
  return key;
}
async function run() {
  if (command === "economics") {
    if (!args[0]) throw Error("Supply a paired measurement file");
    const { economics } = await import("./economics.ts");
    let data: unknown;
    try {
      data = JSON.parse(await readFile(args[0], "utf8"));
    } catch {
      throw Error("Cannot read measurement JSON");
    }
    return economics(data);
  }
  if (command === "migrate") return migrate(root(), org());
  if (command === "verify") return integrity(root(), org());
  if (command === "doctor")
    return { node: process.version, storage: backend(), ...(await integrity(root(), org())) };
  if (command === "backup" || command === "restore") {
    if (!args[0]) throw Error("Specify a backup path");
    return (command === "backup" ? backup : restore)(root(), org(), args[0]);
  }
  if (command === "init") {
    const key = process.env.EVP_DIRECTOR_KEY ?? (await promptKey());
    if (key.length < 16 || key.length > 200) throw Error("Use 16–200 characters");
    const salt = randomBytes(16).toString("hex");
    if (backend() === "postgres") {
      await transaction(root(), true, (run) =>
        run(
          "INSERT INTO plenum_authority(org,verifier) VALUES($1,$2)",
          org(),
          JSON.stringify({ salt, hash: scryptSync(key, salt, 32).toString("hex") }),
        ),
      );
      return { organization: org(), initialized: true };
    }
    await mkdir(root(), { recursive: true, mode: 0o700 });
    await writeFile(
      verifier,
      JSON.stringify({ salt, hash: scryptSync(key, salt, 32).toString("hex") }),
      { mode: 0o600, flag: "wx" },
    );
    return { organization: org(), initialized: true };
  }
  if (command === "keygen" && args[0])
    return keygen(args[0], await promptKey("Identity passphrase"));
  if (command === "endorse" && args[0] && args[1]) {
    const p = await preview(args[0]);
    print(p);
    await endorse(args[1], await promptKey("Identity passphrase"), args[0], digest(p));
    return { endorsed: args[0] };
  }
  if (command === "confirm" || command === "decline") {
    const id = args[0] ?? "",
      p = await preview(id);
    print({ decision: command, ...p });
    if (p.fields.op === "investigation" && p.fields.schedule !== "off")
      print(
        "Approves local model review of future committed snapshots in these registered repositories. Changing the schedule replaces the current plan and cancels unfinished investigation jobs.",
      );
    if (p.swarm && command === "confirm")
      print(
        `Approves and dispatches ${p.swarm.length} internal drafts. ${p.fields.executor === "codex" ? "Listed evidence, acceptance criteria and department instructions go to Codex. Hosted usage may apply." : "Uses configured local inference."} No publication or purchases.`,
      );
    if (p.fields.op === "hosted")
      print(
        "Sends meeting brief, preferences, department context, relevant financial totals and positions to Codex. Hosted usage may apply.",
      );
    if (p.fields.op === "research") print("The query is sent to external literature indexes.");
    const key = await verifyDirector();
    process.env.EVP_DIRECTOR_KEY = key;
    try {
      await confirm(id, digest(p), key, command === "decline");
    } finally {
      delete process.env.EVP_DIRECTOR_KEY;
    }
    if (p.swarm && command === "confirm") {
      const ids = new Set(p.swarm.map((t) => t.task));
      return {
        id,
        decision: command,
        results: taskList(await read())
          .filter((t) => ids.has(t.id))
          .map(({ owner, assignment, state }) => ({
            owner,
            assignment,
            state,
            inspect: `pnpm run evp status detail=${assignment}`,
          })),
      };
    }
    return { id, decision: command };
  }
  if (command === "paper") {
    const id = args[0];
    if (!id || args.length !== 1) throw Error("Supply a tracked meeting ID");
    const report = await permit(true, async () => tools.plenum_quality?.run({ id }));
    if (
      !report ||
      typeof report !== "object" ||
      !("paper" in report) ||
      typeof report.paper !== "string"
    )
      throw Error("A completed tracked decision is required");
    return report.paper;
  }
  const task = tools[command === "admin-review" ? "plenum_review" : `plenum_${command}`];
  if (!task)
    throw Error(
      "Choose tasks, quality, paper, economics, investigate, admin-review, status, cabinet, queue, keygen, endorse, verify, doctor, migrate, backup, restore, meet, assign, report, review, hr, init, confirm or decline",
    );
  const fields: Record<string, string> = {};
  for (const arg of args) {
    const i = arg.indexOf("="),
      k = arg.slice(0, i);
    if (i < 1 || !Object.hasOwn(task.fields, k)) throw Error("Use declared key=value fields only");
    fields[k] = arg.slice(i + 1);
  }
  if (command === "admin-review") {
    await verifyDirector();
    return actor.run("director", () => task.run(fields));
  }
  return permit(!!task.readOnly, () => task.run(fields));
}
try {
  const result = await run();
  if (command === "paper" && typeof result === "string") process.stdout.write(result);
  else print(result);
} catch (e) {
  console.error(
    e instanceof Error && !("code" in e) && !(e instanceof SyntaxError)
      ? e.message
      : "Action failed",
  );
  process.exitCode = 1;
}
