import { randomUUID } from "node:crypto";
import { githubOrigin, type Source } from "./evidence.ts";
import { type Ledger, read } from "./ledger.ts";
import { guard, policy } from "./policy.ts";

export async function origins(sources: Source[], signals?: string) {
  if (!signals) return [];
  if (signals !== "github") throw Error("Choose github or omit signals");
  return Promise.all(sources.map(githubOrigin));
}
async function get(path: string, version: number) {
  const token = process.env.OPS_MCP_TOKEN;
  if (!token) return null;
  const s = await read();
  guard(s, "research");
  if (policy(s).version !== version) throw Error("Policy changed");
  const id = randomUUID();
  try {
    const res = await fetch("http://127.0.0.1:47821/mcp/github", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id,
        method: "tools/call",
        params: { name: "github_api_get", arguments: { path } },
      }),
    });
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    const msg = await res.json();
    if (msg?.id !== id || msg.jsonrpc !== "2.0" || msg.error || msg.result?.isError) return null;
    return JSON.parse(msg.result.content[0].text);
  } catch {
    return null;
  }
}
function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}
function traffic(data: unknown, key: "views" | "clones") {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const days = record[key];
  if (
    !Array.isArray(days) ||
    !days.every(
      (d) => typeof d?.timestamp === "string" && /^\d{4}-\d\d-\d\dT00:00:00Z$/.test(d.timestamp),
    )
  )
    return null;
  return {
    total: count(record.count),
    unique: count(record.uniques),
    first: days[0]?.timestamp,
    last: days.at(-1)?.timestamp,
  };
}
export async function visibility(state: Ledger, sources: Source[], slugs: string[]) {
  if (!slugs.length) return [];
  guard(state, "research");
  const version = policy(state).version;
  return Promise.all(
    slugs.map(async (slug, index) => {
      const path = `repos/${slug}`;
      const metadata = await get(path, version);
      const base = {
        repo: sources[index]?.name,
        source: `https://github.com/${slug}`,
        observed: new Date().toISOString(),
      };
      if (
        metadata?.visibility !== "public" ||
        typeof metadata.full_name !== "string" ||
        metadata.full_name.toLowerCase() !== slug.toLowerCase()
      )
        return { ...base, status: "Unavailable or nonpublic. No adoption inference." };
      const views = traffic(await get(`${path}/traffic/views`, version), "views");
      const clones = traffic(await get(`${path}/traffic/clones`, version), "clones");
      const stars = count(metadata.stargazers_count),
        forks = count(metadata.forks_count);
      const topics = Array.isArray(metadata.topics) ? metadata.topics.length : null;
      const homepage =
        metadata.homepage === null
          ? false
          : typeof metadata.homepage === "string"
            ? !!metadata.homepage.trim()
            : null;
      const opportunities: string[] = [];
      if (topics === 0) opportunities.push("Draft accurate GitHub topics for discovery.");
      if (homepage === false)
        opportunities.push("Evaluate a documentation or demo link for the homepage.");
      if (stars === 0 || forks === 0)
        opportunities.push(
          "First verify why an audience would switch. If the result is distinctive, test a demonstration on LinkedIn or a relevant community that allows it. Measure repeat use.",
        );
      if (!views || !clones)
        opportunities.push("Traffic evidence incomplete. Do not infer zero use.");
      else if (clones.unique !== null && views.unique !== null && clones.unique > views.unique)
        opportunities.push("Check automation and CI before interpreting clones as users.");
      return {
        ...base,
        status: "public",
        stars,
        forks,
        topics,
        homepage,
        views,
        clones,
        opportunities,
      };
    }),
  );
}
