import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { join } from "node:path";
import { harnessEnv } from "./codex.ts";
import { Refused } from "./pilot-client.ts";

type Job = {
  fields: Record<string, string>;
  done: (value: Record<string, unknown>) => void;
  fail: (err: Error) => void;
};
function respond(res: ServerResponse, id: string, code?: string) {
  const delta = code
    ? {
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id,
            type: "function",
            function: { name: "execute", arguments: JSON.stringify({ code }) },
          },
        ],
      }
    : { role: "assistant", content: "complete" };
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  for (const choice of [
    { delta, finish_reason: null },
    { delta: {}, finish_reason: code ? "tool_calls" : "stop" },
  ]) {
    res.write(
      `data: ${JSON.stringify({ object: "chat.completion.chunk", id, created: 1, model: "fixture", choices: [{ index: 0, ...choice }] })}\n\n`,
    );
  }
  res.end("data: [DONE]\n\n");
}

// Only the fixed fixture supplies calls. No prompt or returned tool content is evaluated.
export function openCode(entry: string, home: string) {
  const path = `/${randomUUID()}`;
  let child: ChildProcess | undefined,
    pending: ServerResponse | undefined,
    busy: Job[] = [],
    id = "",
    failure: Error | undefined;
  const queue: Job[] = [];
  function stop() {
    failure = Error("OpenCode pilot transport stopped");
    for (const job of [...busy, ...queue]) job.fail(failure);
    busy = [];
    queue.length = 0;
  }
  function dispatch() {
    if (!pending || !queue.length || busy.length) return;
    busy = queue.splice(0);
    id = randomUUID();
    respond(
      pending,
      id,
      `return await Promise.allSettled(${JSON.stringify(busy.map((j) => j.fields))}.map(fields=>tools.plenum.plenum_investigate(fields)))`,
    );
    pending = undefined;
  }
  const server = createServer(async (req, res) => {
    try {
      if (req.method !== "POST" || req.url !== `${path}/chat/completions`) {
        res.writeHead(404).end();
        return;
      }
      let raw = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        raw += part;
        if (raw.length > 8000000) throw Error("Request too large");
      }
      const body = JSON.parse(raw);
      if (!body.tools?.length) {
        respond(res, randomUUID());
        return;
      }
      if (
        !body.tools.some((t: { function: { name: string } }) => t.function.name === "execute") ||
        pending
      )
        throw Error("Missing Code Mode");
      if (busy.length) {
        const reply = body.messages.at(-1);
        if (reply?.role !== "tool" || reply.tool_call_id !== id)
          throw Error("Unexpected tool result");
        const values = JSON.parse(reply.content);
        if (!Array.isArray(values) || values.length !== busy.length) throw Error("Invalid batch");
        busy.forEach((j, i) => {
          const result = values[i];
          if (result.status === "fulfilled") j.done(result.value);
          else j.fail(new Refused(result.reason?.message ?? "Rejected"));
        });
        busy = [];
      }
      pending = res;
      setImmediate(dispatch);
    } catch {
      res.writeHead(400).end();
      stop();
    }
  });
  return {
    async start() {
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      const addr = server.address();
      if (!addr || typeof addr === "string") throw Error("Loopback unavailable");
      const config = {
        providers: {
          pilot: {
            name: "Pilot",
            package: "@ai-sdk/openai-compatible",
            settings: { baseURL: `http://127.0.0.1:${addr.port}${path}` },
            models: { fixture: { name: "Fixture" } },
          },
        },
        mcp: { servers: { plenum: { type: "local", command: [process.execPath, entry] } } },
      };
      await writeFile(join(home, "opencode.json"), JSON.stringify(config));
      const env = {
        ...harnessEnv(),
        XDG_DATA_HOME: join(home, "data"),
        XDG_CONFIG_HOME: join(home, "config"),
        XDG_CACHE_HOME: join(home, "cache"),
        XDG_STATE_HOME: join(home, "state"),
        USERPROFILE: home,
        HOME: home,
        LOCALAPPDATA: home,
        APPDATA: home,
        EVP_HOME: home,
        EVP_ORG: "trial",
      };
      child = spawn(
        process.env.PLENUM_OPENCODE_BIN || "opencode",
        [
          "run",
          "--standalone",
          "--archived",
          "--model",
          "pilot/fixture",
          "--format",
          "json",
          "Local fixture",
        ],
        { cwd: home, env, windowsHide: true, timeout: 180000, stdio: "ignore" },
      );
      child.on("error", stop);
      child.on("close", stop);
    },
    call(fields: Record<string, string>) {
      return new Promise<Record<string, unknown>>((done, fail) => {
        if (failure) {
          fail(failure);
          return;
        }
        queue.push({ fields, done, fail });
        setImmediate(dispatch);
      });
    },
    async close() {
      if (pending) respond(pending, randomUUID());
      if (child?.pid && child.exitCode === null && child.signalCode === null) {
        const proc = child;
        const timer = setTimeout(() => proc.kill(), 5000);
        try {
          await once(proc, "close");
        } finally {
          clearTimeout(timer);
        }
      }
      server.close();
      server.closeAllConnections();
    },
  };
}
