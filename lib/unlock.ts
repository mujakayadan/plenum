import { emitKeypressEvents } from "node:readline";
export async function promptKey() {
  if (!process.stdin.isTTY) throw Error("Use an interactive terminal");
  process.stdout.write("Director key (at least 16 characters, hidden, reuse on restart): ");
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  return new Promise<string>((done) => {
    let value = "";
    function press(str: string, k: { name: string; ctrl: boolean }) {
      if (k.ctrl && k.name === "c") process.exit(130);
      if (k.name === "return") {
        process.stdin.off("keypress", press);
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write("\n");
        done(value.trim());
      } else if (k.name === "backspace") value = value.slice(0, -1);
      else if (str && !k.ctrl && str.length === 1) value += str;
    }
    process.stdin.on("keypress", press);
  });
}
