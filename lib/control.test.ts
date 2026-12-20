// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { confirm, preview, request } from "./control.ts";
import { digest, read } from "./ledger.ts";
import { tools } from "./tools.ts";

it("routes work and separates harness reporting from privileged changes", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-")),
    key = randomUUID();
  vi.stubEnv("EVP_HOME", dir);
  vi.stubEnv("EVP_DIRECTOR_KEY", key);
  try {
    expect(await tools.plenum_cabinet?.run({ brief: "hire a specialist" })).toMatchObject({
      recommended: expect.arrayContaining([expect.objectContaining({ name: "HR" })]),
    });
    await tools.plenum_report?.run({ from: "HR", to: "Board", text: "Review candidates" });
    expect((await read()).conversation).toHaveLength(1);
    const status = tools.plenum_status;
    if (!status) throw Error("Missing status");
    const snapshot = await status.run({});
    expect(snapshot).toMatchObject({ counts: { messages: 1 } });
    expect(JSON.stringify(snapshot)).not.toContain("Review candidates");
    expect(await status.run({ view: "records" })).toMatchObject({
      conversation: [{ text: "Review candidates" }],
    });
    await expect(status.run({ view: "everything" })).rejects.toThrow("summary or records");
    const { id } = await request({ op: "manage", action: "chair", chair: "Product" });
    const hash = digest(await preview(id));
    await expect(confirm(id, hash, "wrong")).rejects.toThrow();
    await expect(confirm(id, "other", key)).rejects.toThrow();
    expect((await read()).operations).toBeUndefined();
    await confirm(id, hash, key);
    expect((await read()).operations).toMatchObject({ chair: "Product" });
    await expect(confirm(id, hash, key)).rejects.toThrow();
    await expect(request({ op: "settings", key: "reject" })).rejects.toThrow();
  } finally {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  }
});
