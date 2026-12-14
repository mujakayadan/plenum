import { access } from "node:fs/promises";
import { join } from "node:path";
import { backend, transaction } from "./database.ts";
import { org, root } from "./ledger.ts";

export async function signal() {
  if (backend() === "sqlite") {
    try {
      await access(join(root(), "plenum.sqlite"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      return { revision: 0, online: false, stamp: 0 };
    }
  }
  const [row] = await transaction(root(), false, (run) =>
    run(
      "SELECT (SELECT revision FROM plenum_space WHERE org=$1) AS revision,(SELECT stamp FROM plenum_beat WHERE org=$1) AS stamp",
      org(),
    ),
  );
  const stamp = Number(row?.stamp ?? 0);
  return { revision: Number(row?.revision ?? 0), online: Date.now() - stamp < 45000, stamp };
}
export async function recent() {
  return transaction(root(), false, (run) =>
    run(
      "SELECT revision,stamp,actor,hash FROM plenum_history WHERE org=$1 ORDER BY revision DESC LIMIT 20",
      org(),
    ),
  );
}
