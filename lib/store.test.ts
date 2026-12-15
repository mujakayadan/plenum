// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { edit, log, org, read, root } from "./ledger.ts";
import { signal } from "./monitor.ts";
import { enqueue, heartbeat, runNext } from "./runtime.ts";
import { backup, integrity, migrate, restore } from "./store.ts";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "plenum-db-"));
  vi.stubEnv("EVP_HOME", dir);
  vi.stubEnv("EVP_ORG", `test-${randomUUID().slice(0, 12)}`);
  vi.stubEnv("PLENUM_DATABASE_URL", undefined);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
it("leaves a readable empty database after rejecting the first mutation", async () => {
  await expect(
    edit((s) => {
      log(s, "uncommitted");
      throw Error("denied");
    }),
  ).rejects.toThrow("denied");
  expect((await read()).events).toHaveLength(0);
  expect((await integrity(root(), org())).revision).toBe(0);
});
async function exercise() {
  const name = org();
  await mkdir(root());
  const source = { events: [{ summary: "source", at: "2026-01-01" }], requests: [] };
  await writeFile(join(root(), "ledger.json"), JSON.stringify(source));
  await migrate(root(), name);
  expect(await read()).toEqual(source);
  await expect(
    edit((s) => {
      log(s, "rollback");
      throw Error("abort");
    }),
  ).rejects.toThrow("abort");
  await Promise.all(Array.from({ length: 10 }, (_, i) => edit((s) => log(s, String(i)))));
  expect((await read()).events.length).toBe(11);
  expect((await read("other")).events).toHaveLength(0);
  expect((await integrity(root(), name)).revision).toBe(11);
  const file = join(dir, "snapshot");
  await backup(root(), name, file);
  await expect(restore(root(), name, file)).rejects.toThrow("empty");
  await expect(restore(root("other"), "other", file)).rejects.toThrow("Invalid");
  return file;
}
it("migrates, serializes, rolls back and restores only into an empty SQLite destination", async () => {
  const file = await exercise();
  const path = join(dir, "recovery");
  await restore(path, org(), file);
  vi.stubEnv("EVP_HOME", join(dir, "restored"));
  await restore(root(), org(), file);
  expect((await read()).events.length).toBe(12);
  const db = new DatabaseSync(join(root(), "plenum.sqlite"));
  try {
    db.exec("UPDATE plenum_history SET actor='invalid'");
  } finally {
    db.close();
  }
  await expect(integrity(root(), org())).rejects.toThrow();
  await writeFile(file, (await readFile(file, "utf8")).replace("source", "changed"));
  await expect(restore(path, org(), file)).rejects.toThrow("Invalid");
});
it.runIf(process.env.PLENUM_TEST_DATABASE_URL)(
  "uses independent PostgreSQL transactions",
  async () => {
    vi.stubEnv("PLENUM_DATABASE_URL", process.env.PLENUM_TEST_DATABASE_URL);
    await exercise();
    await heartbeat();
    expect((await signal()).online).toBe(true);
    await edit((s) =>
      enqueue(s, {
        key: "test",
        topic: "Pilot",
        mode: "simulation",
        seats: ["Sales", "Marketing"],
        kind: "meeting",
      }),
    );
    expect((await Promise.all([runNext("first"), runNext("second")])).filter(Boolean)).toHaveLength(
      1,
    );
    expect((await read()).runtime?.jobs[0]?.state).toBe("completed");
  },
  30000,
);
