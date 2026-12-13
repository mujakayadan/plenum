// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { read } from "./ledger.ts";
import { literature, proposeResearch } from "./research.ts";
import { modelFor } from "./roles.ts";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("keeps the private brief out of the authorized search and binds the results to a proposal", async () => {
  const dir = await mkdtemp(join(tmpdir(), "rd-test-"));
  try {
    const key = randomUUID();
    vi.stubEnv("EVP_HOME", dir);
    vi.stubEnv("EVP_ORG", "test");
    vi.stubEnv("EVP_MODEL_RD", "research-fixture");
    vi.stubEnv("EVP_DIRECTOR_KEY", key);
    vi.stubEnv("OPS_MCP_TOKEN", randomUUID());
    const hub = vi.fn(async (_url: string, init: RequestInit) => {
      expect(JSON.parse(String(init.body)).params).toEqual({
        name: "research_search",
        arguments: {
          query: "public query",
          limit: 5,
          sources: ["openalex", "arxiv", "semanticscholar"],
        },
      });
      return Response.json({
        result: {
          content: [
            {
              text: JSON.stringify({
                works: [{ title: "Sample", year: 2025, doi: "example-id" }],
                warnings: ["partial"],
              }),
            },
          ],
        },
      });
    });
    vi.stubGlobal("fetch", hub);
    const f = new FormData();
    f.set("query", "public query");
    f.set("draft", "private brief");
    await expect(proposeResearch(f)).rejects.toThrow();
    expect(hub).not.toHaveBeenCalled();
    f.set("key", key);
    await proposeResearch(f);
    expect(hub).toHaveBeenCalledTimes(1);
    const q = (await read()).requests[0];
    expect(q?.terms.recipient).toBe("R&D");
    expect(q?.status).toBe("pending");
    expect(q?.terms.artifact).toContain("private brief");
    expect(q?.terms.artifact).toContain("example-id");
    expect(q?.terms.artifact).toContain("Partial index coverage");
    expect(modelFor("R&D")).toBe("research-fixture");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
it("does not invent evidence when indexes are empty", async () => {
  vi.stubEnv("OPS_MCP_TOKEN", randomUUID());
  vi.stubGlobal("fetch", async () =>
    Response.json({ result: { structuredContent: { works: [] } } }),
  );
  await expect(literature("empty query")).rejects.toThrow("No matching sources");
});
