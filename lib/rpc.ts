import { createInterface } from "node:readline";
import { permit } from "./policy.ts";

type Fields = Record<string, string>;
export type Tool = {
  description: string;
  fields: Fields;
  required?: string[];
  readOnly?: boolean;
  run: (input: Fields) => Promise<unknown>;
};
export function serve(name: string, tools: Record<string, Tool>) {
  const stream = createInterface({ input: process.stdin, crlfDelay: Infinity });
  async function handle(line: string) {
    let id: unknown = null;
    const send = (message: object) =>
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, ...message })}\n`);
    try {
      const req = JSON.parse(line);
      if (req.id === undefined) return;
      id = req.id;
      if (req.method === "initialize")
        return send({
          result: {
            protocolVersion: req.params?.protocolVersion ?? "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name, version: "0.2.0" },
          },
        });
      if (req.method === "ping") return send({ result: {} });
      if (req.method === "tools/list")
        return send({
          result: {
            tools: Object.entries(tools).map(([name, t]) => ({
              name,
              description: t.description,
              annotations: { readOnlyHint: !!t.readOnly, destructiveHint: false },
              inputSchema: {
                type: "object",
                properties: Object.fromEntries(
                  Object.entries(t.fields).map(([k, description]) => [
                    k,
                    { description, type: "string" },
                  ]),
                ),
                required: t.required ?? [],
                additionalProperties: false,
              },
            })),
          },
        });
      if (req.method !== "tools/call")
        return send({ error: { code: -32601, message: "Unknown method" } });
      const tool = Object.hasOwn(tools, req.params.name) ? tools[req.params.name] : undefined;
      const input = req.params.arguments ?? {};
      if (
        !tool ||
        typeof input !== "object" ||
        Array.isArray(input) ||
        Object.entries(input).some(
          ([k, v]) => !Object.hasOwn(tool.fields, k) || typeof v !== "string" || v.length > 4000,
        ) ||
        tool.required?.some((k) => !input[k]?.trim())
      )
        return send({ error: { code: -32602, message: "Invalid tool or fields" } });
      try {
        const value = await permit(!!tool.readOnly, () => tool.run(input));
        send({
          result: { content: [{ type: "text", text: JSON.stringify(value ?? { ok: true }) }] },
        });
      } catch (err) {
        send({
          result: {
            isError: true,
            content: [
              {
                type: "text",
                text:
                  err instanceof Error &&
                  !(err instanceof SyntaxError) &&
                  !("code" in err) &&
                  err.message
                    ? err.message
                    : "Operation unavailable. Check configuration and current state.",
              },
            ],
          },
        });
      }
    } catch {
      send({ error: { code: -32700, message: "Invalid request" } });
    }
  }
  stream.on("line", (line) => {
    void handle(line);
  });
}
