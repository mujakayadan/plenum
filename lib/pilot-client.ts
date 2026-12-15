import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { harnessEnv } from "./codex.ts";

type Reply = {
  content?: { text?: string }[];
  isError?: boolean;
  thread?: { id?: string };
  tools?: { name: string }[];
};
type Pending = { done: (r: Reply) => void; fail: (err: Error) => void; timer: NodeJS.Timeout };
export function client(entry: string, home: string, host: boolean) {
  const env = { ...harnessEnv(), EVP_ORG: "trial", EVP_HOME: home };
  const server = "plenum_pilot";
  const args = host
    ? [
        "app-server",
        "-c",
        `mcp_servers.${server}={command="node",args=[${JSON.stringify(entry)}],env={EVP_HOME=${JSON.stringify(home)},EVP_ORG="trial",PLENUM_DATABASE_URL="",PLENUM_IDENTITY_FILE=""}}`,
      ]
    : [entry];
  const child = spawn(
    host ? (process.platform === "win32" ? "codex.exe" : "codex") : process.execPath,
    args,
    { env, cwd: home, windowsHide: true, stdio: "pipe" },
  );
  child.stderr.resume();
  const lines = createInterface({ input: child.stdout });
  const pending = new Map<number, Pending>();
  let sequence = 0,
    threadId: string | undefined;
  function stop() {
    for (const p of pending.values()) {
      clearTimeout(p.timer);
      p.fail(Error("Pilot transport closed"));
    }
    pending.clear();
  }
  child.on("error", stop);
  child.stdin.on("error", stop);
  child.on("close", stop);
  lines.on("line", (line) => {
    let msg: { method?: string; id?: number; error?: { code?: number }; result?: Reply };
    try {
      msg = JSON.parse(line);
    } catch {
      stop();
      return;
    }
    if (!msg || typeof msg !== "object") return;
    if (msg.method) {
      if (msg.id !== undefined)
        child.stdin.write(
          `${JSON.stringify({ id: msg.id, jsonrpc: "2.0", error: { code: -32601, message: "Interactive approval required" } })}\n`,
        );
      return;
    }
    if (msg.id === undefined) return;
    const p = pending.get(msg.id);
    if (!p) return;
    clearTimeout(p.timer);
    pending.delete(msg.id);
    if (msg.error) p.fail(Error(`Pilot RPC failed, code ${String(msg.error.code)}`));
    else if (msg.result) p.done(msg.result);
    else p.fail(Error("Invalid RPC response"));
  });
  function rpc(method: string, params: object): Promise<Reply> {
    const id = ++sequence;
    return new Promise((done, fail) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        fail(Error(`Pilot deadline exceeded for ${method}`));
      }, 30000);
      pending.set(id, { timer, done, fail });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });
  }
  return {
    async start() {
      const clientInfo = { name: "plenum_pilot", version: "1.0.0" };
      await rpc(
        "initialize",
        host
          ? { clientInfo, capabilities: { experimentalApi: true } }
          : { clientInfo, protocolVersion: "2025-06-18", capabilities: {} },
      );
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", method: host ? "initialized" : "notifications/initialized" })}\n`,
      );
      if (host) {
        threadId = (await rpc("thread/start", { ephemeral: true, cwd: home, sandbox: "read-only" }))
          .thread?.id;
        if (!threadId) throw Error("Missing pilot thread");
      } else if (!(await rpc("tools/list", {})).tools?.some((t) => t.name === "plenum_investigate"))
        throw Error("Investigation tool missing");
    },
    async call(fields: Record<string, string>) {
      const tool = "plenum_investigate";
      const result = await (host
        ? rpc("mcpServer/tool/call", { threadId, server, tool, arguments: fields })
        : rpc("tools/call", { name: tool, arguments: fields }));
      const text = result.content?.[0]?.text;
      if (!text) throw Error("Missing tool response");
      if (result.isError) throw new Refused(text);
      return JSON.parse(text) as Record<string, unknown>;
    },
    async close() {
      lines.close();
      stop();
      if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
      const timer = setTimeout(() => child.kill(), 2500);
      try {
        const closed = once(child, "close");
        child.stdin.end();
        await closed;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
export class Refused extends Error {}
