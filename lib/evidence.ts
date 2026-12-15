import { execFile } from "node:child_process";
import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { digest, root } from "./ledger.ts";

export type Source = { name: string; binding: string; commit: string };
export type Reference = { repo: string; path: string; start: number; end: number; blob: string };
const run = promisify(execFile);
async function git(cwd: string, ...args: string[]) {
  const { stdout } = await run("git", ["--no-pager", "--no-replace-objects", ...args], {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    timeout: 10000,
    maxBuffer: 4 * 1024 * 1024,
    env: {
      NODE_ENV: "production",
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      HOME: process.env.HOME,
      USERPROFILE: process.env.USERPROFILE,
      GIT_OPTIONAL_LOCKS: "0",
      GIT_NO_LAZY_FETCH: "1",
      GIT_TERMINAL_PROMPT: "0",
      GIT_ALLOW_PROTOCOL: "",
    },
  });
  return stdout;
}
async function resolveRoot(name: string) {
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) throw Error("Invalid repository alias");
  const map = JSON.parse(await readFile(join(root(), "repositories.json"), "utf8"));
  const path = Object.hasOwn(map, name) ? map[name] : null;
  if (typeof path !== "string" || !isAbsolute(path)) throw Error("Repository is not registered");
  const cwd = await realpath(path);
  if ((await realpath((await git(cwd, "rev-parse", "--show-toplevel")).trim())) !== cwd)
    throw Error("Expected Git root");
  return cwd;
}
export async function pin(repos: string) {
  const names = repos.split(",").map((n) => n.trim());
  if (names.length > 4 || new Set(names).size !== names.length)
    throw Error("Select one to four distinct repositories");
  return Promise.all(
    names.map(async (name) => {
      const cwd = await resolveRoot(name);
      const commit = (await git(cwd, "rev-parse", "--verify", "HEAD^{commit}")).trim();
      if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit)) throw Error("Invalid revision");
      return { name, binding: digest(cwd), commit };
    }),
  );
}
export function scope(sources: Source[]) {
  return digest(sources.map(({ name, binding }) => [name, binding]));
}
function allowed(path: string) {
  return (
    path.length <= 240 &&
    /^[a-zA-Z0-9_@/ .-]+\.(?:md|ts|tsx|js|mjs|jsx|py|go|rs|java|css|html|toml|json|yaml|yml)$/i.test(
      path,
    ) &&
    !/(^|\/)\.(?!github\/workflows\/)|secret|password|credential|private[-_]?key|\.env|\.pem|\.lock\.|lock\.yaml|(^|\/)(?:vendor|dist|node_modules|build|fixtures?)(\/|$)/i.test(
      path,
    )
  );
}
export async function inspect(source: Source, path?: string, line = 1, filter = "", offset = 0) {
  const cwd = await resolveRoot(source.name);
  if (digest(cwd) !== source.binding || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(source.commit))
    throw Error("Repository binding changed");
  const files = await manifest(cwd, source);
  if (!path) {
    if (!Number.isSafeInteger(offset) || offset < 0 || filter.length > 100)
      throw Error("Invalid pagination");
    const list = [...files.keys()].filter((p) => p.toLowerCase().includes(filter.toLowerCase()));
    return {
      repo: source.name,
      commit: source.commit,
      total: list.length,
      files: list.slice(offset, offset + 80),
    };
  }
  const blob = files.get(path);
  if (!blob || !Number.isSafeInteger(line) || line < 1)
    throw Error("Choose a listed path and positive line");
  const data = await git(cwd, "cat-file", "blob", blob);
  if (data.includes("\0") || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(data))
    throw Error("Restricted content");
  const lines = data.split(/\r?\n/);
  if (line > lines.length) throw Error("Line beyond file");
  const text: string[] = [];
  let length = 0;
  for (const raw of lines.slice(line - 1, line + 79)) {
    const clean =
      /\b(?:token|password|secret|api[_-]?key|authorization)\b["']?\s*[:=]|Bearer\s+\S+|gh[pousr]_|sk-[A-Za-z0-9]{16}/i.test(
        raw,
      )
        ? "[redacted]"
        : raw.slice(0, 500);
    length += clean.length;
    if (length > 7000) break;
    text.push(`${String(line + text.length)} ${clean}`);
  }
  const reference: Reference = {
    repo: source.name,
    path,
    start: line,
    end: line + text.length - 1,
    blob,
  };
  return { commit: source.commit, reference, lines: text };
}

const manifests = new Map<string, Promise<Map<string, string>>>();
async function manifest(cwd: string, source: Source) {
  const key = source.binding + source.commit;
  const previous = manifests.get(key);
  if (previous) return previous;
  if (manifests.size >= 4) {
    const first = manifests.keys().next().value;
    if (first) manifests.delete(first);
  }
  const pending = loadManifest(cwd, source);
  manifests.set(key, pending);
  try {
    return await pending;
  } catch (error) {
    if (manifests.get(key) === pending) manifests.delete(key);
    throw error;
  }
}
async function loadManifest(cwd: string, source: Source) {
  const tree = await git(cwd, "ls-tree", "-rlz", source.commit);
  const files = new Map<string, string>();
  for (const row of tree.split("\0")) {
    const match = /^100(?:644|755) blob ([a-f0-9]{40,64}) +(\d+)\t(.+)$/.exec(row);
    if (match?.[3] && match[1] && Number(match[2]) <= 262144 && allowed(match[3]))
      files.set(match[3], match[1]);
  }
  return files;
}

export async function githubOrigin(source: Source) {
  const cwd = await resolveRoot(source.name);
  if (digest(cwd) !== source.binding) throw Error("Repository scope changed");
  let raw: string;
  try {
    raw = (await git(cwd, "config", "--local", "--get", "remote.origin.url")).trim();
  } catch {
    throw Error("GitHub origin unavailable");
  }
  const slug =
    /^(?:https:\/\/github\.com\/|git@github\.com:)([a-z0-9-]{1,39}\/[a-z0-9_.-]{1,100}?)((?:\.git)?)$/i.exec(
      raw,
    )?.[1];
  if (!slug || slug.includes("..") || slug.endsWith("/."))
    throw Error("Expected a plain GitHub origin");
  return slug;
}
