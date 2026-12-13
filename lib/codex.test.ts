// @vitest-environment node
import { existsSync } from "node:fs";
import { Writable } from "node:stream";
import { codexAsk } from "./codex.ts";

const launch = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ execFile: launch }));
function fixture(output: string) {
  let input = "";
  launch.mockImplementationOnce(
    (
      _command: string,
      _args: string[],
      _options: unknown,
      done: (err: null, stdout: string) => void,
    ) => ({
      stdin: new Writable({
        write(bytes, _encoding, next) {
          input += bytes.toString();
          next();
        },
        final(next) {
          done(null, output);
          next();
        },
      }),
    }),
  );
  return () => JSON.parse(input);
}
it("transmits evidence by stdin in a disposable working directory", async () => {
  const data = fixture("  assessment  ");
  await expect(codexAsk("Product", "evaluate", "sample brief")).resolves.toMatchObject({
    text: "assessment",
  });
  expect(data()).toMatchObject({ seat: "Product", evidence: "sample brief" });
  const call = launch.mock.calls[0];
  if (!call) throw Error("missing call");
  expect(call[1]).toContain("--ephemeral");
  expect(call[1]).toContain("read-only");
  expect(call[1]).not.toContain("sample brief");
  expect(existsSync(call[2].cwd)).toBe(false);
});
it.each(["", "a".repeat(8001)])("rejects invalid CLI output %#", async (output) => {
  fixture(output);
  await expect(codexAsk("Chair", "summarize", "evidence")).rejects.toThrow("unavailable");
});
