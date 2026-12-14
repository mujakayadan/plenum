import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { digest, edit, field, type Ledger, log, org, read } from "./ledger.ts";
import { actor } from "./store.ts";

type Principal = {
  id: string;
  name: string;
  key: string;
  role: "reviewer" | "observer" | "operator";
  expires: number;
  revoked: boolean;
};
export type Governance = {
  version: number;
  principals: Principal[];
  dual: boolean;
  shadow: boolean;
  hosted: boolean;
  externalResearch: boolean;
  cap: number;
  seats: number;
};
export function policy(s: Ledger): Governance {
  s.governance ??= {
    version: 1,
    principals: [],
    dual: false,
    shadow: false,
    hosted: true,
    externalResearch: true,
    cap: 99999999999,
    seats: 15,
  };
  return s.governance;
}
export function guard(s: Ledger, action: string, cents = 0) {
  const p = policy(s);
  if (
    s.runtime?.halted &&
    ["hosted", "research", "execute", "approve", "meet", "queue"].includes(action)
  )
    throw Error("Emergency stop is active");
  if (p.shadow && ["hosted", "research", "execute", "approve"].includes(action))
    throw Error("Shadow mode");
  if (
    (action === "hosted" && !p.hosted) ||
    (action === "research" && !p.externalResearch) ||
    cents > p.cap
  )
    throw Error("Policy denied this action");
}
export function configure(s: Ledger, f: FormData) {
  const g = policy(s),
    action = field(f, "action");
  if (action === "enroll") {
    const key = field(f, "publicKey"),
      role = field(f, "role");
    const publicKey = createPublicKey({
      key: Buffer.from(key, "base64url"),
      type: "spki",
      format: "der",
    });
    if (
      publicKey.asymmetricKeyType !== "ed25519" ||
      publicKey.export({ format: "der", type: "spki" }).toString("base64url") !== key ||
      !["operator", "reviewer", "observer"].includes(role)
    )
      throw Error("Invalid public identity");
    const id = digest(key),
      days = Number(field(f, "days"));
    if (g.principals.some((p) => p.id === id) || !Number.isInteger(days) || days < 1 || days > 365)
      throw Error("Invalid enrollment");
    g.principals.push({
      id,
      name: field(f, "name", 80),
      role: role as Principal["role"],
      key,
      revoked: false,
      expires: Date.now() + days * 86400000,
    });
  } else if (action === "revoke") {
    const p = g.principals.find((p) => p.id === field(f, "identity"));
    if (!p) throw Error("Unknown identity");
    p.revoked = true;
  } else if (action === "limits") {
    for (const k of ["dual", "shadow", "hosted", "externalResearch"] as const)
      if (f.has(k)) {
        const v = field(f, k);
        if (v !== "on" && v !== "off") throw Error("Choose on or off");
        g[k] = v === "on";
      }
    for (const k of ["cap", "seats"] as const)
      if (f.has(k)) {
        const n = Number(field(f, k));
        if (
          !Number.isSafeInteger(n) ||
          n < (k === "seats" ? 2 : 0) ||
          n > (k === "seats" ? 15 : 99999999999)
        )
          throw Error("Invalid policy limit");
        g[k] = n;
      }
  } else throw Error("Unknown policy action");
  if (g.dual && g.principals.filter((p) => p.role === "reviewer" && active(p)).length < 2)
    throw Error("Keep two active reviewers for continuity");
  g.version++;
  log(s, `Governance v${g.version} · ${action}`);
}
function active(p: Principal) {
  return !p.revoked && p.expires > Date.now();
}
export function checkQuorum(s: Ledger, id: string, hash: string) {
  const g = policy(s),
    a = s.approvals?.find((a) => a.id === id);
  if (!a) throw Error("No review");
  if (
    !g.dual ||
    ["pause", "halt", "reject", "revoke", "suspend", "terminate", "cancel"].includes(
      a.fields.op ?? "",
    )
  )
    return;
  if (
    !a.endorsements?.some((e) => {
      const p = g.principals.find((p) => p.id === e.identity && p.role === "reviewer" && active(p));
      return (
        p &&
        hash === e.hash &&
        verify(
          null,
          Buffer.from(hash),
          { key: Buffer.from(p.key, "base64url"), type: "spki", format: "der" },
          Buffer.from(e.signature, "base64url"),
        )
      );
    })
  )
    throw Error("Independent reviewer signature required");
}
export async function keygen(file: string, passphrase: string) {
  if (passphrase.length < 16) throw Error("Use a long private passphrase");
  const pair = generateKeyPairSync("ed25519");
  await writeFile(
    file,
    pair.privateKey.export({ format: "pem", type: "pkcs8", cipher: "aes-256-cbc", passphrase }),
    { flag: "wx", mode: 0o600 },
  );
  const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url");
  return { identity: digest(publicKey), publicKey };
}
async function identity(file: string, passphrase: string) {
  const key = createPrivateKey({ key: await readFile(file), passphrase });
  const id = digest(
    createPublicKey(key).export({ format: "der", type: "spki" }).toString("base64url"),
  );
  return { key, id };
}
export async function endorse(file: string, passphrase: string, ticket: string, hash: string) {
  const { key, id } = await identity(file, passphrase);
  const signature = sign(null, Buffer.from(hash), key).toString("base64url");
  await actor.run(`reviewer:${id}`, () =>
    edit((s) => {
      const a = s.approvals?.find(
        (a) => a.id === ticket && a.status === "pending" && a.expires > Date.now(),
      );
      if (
        !a ||
        !policy(s).principals.some((p) => p.id === id && active(p) && p.role === "reviewer")
      )
        throw Error("Not an active reviewer");
      a.endorsements ??= [];
      a.endorsements.push({ identity: id, signature, hash });
      log(s, `Endorsement · ${ticket} · ${id}`);
    }),
  );
}
export async function permit<T>(readOnly: boolean, fn: () => Promise<T>) {
  const file = process.env.PLENUM_IDENTITY_FILE;
  if (!file && !process.env.PLENUM_DATABASE_URL && process.env.PLENUM_REQUIRE_IDENTITY !== "1")
    return actor.run("harness:local", fn);
  if (!file) throw Error(`Configure a registered identity for ${org()}`);
  const { id } = await identity(file, process.env.PLENUM_IDENTITY_PASSPHRASE ?? "");
  const p = policy(await read()).principals.find((p) => p.id === id && active(p));
  if (!p || (!readOnly && p.role !== "operator")) throw Error("Insufficient role");
  return actor.run(`${p.role}:${id}`, fn);
}
