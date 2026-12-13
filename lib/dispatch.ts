import { authorize, execute } from "./gate.ts";
import { edit, log } from "./ledger.ts";
import { infer, office } from "./meet.ts";
import { modelFor, roles } from "./roles.ts";
export function providerFor(name: string) {
  if (!roles.some((role) => role.name === name)) throw Error("Unknown department");
  const model = modelFor(name);
  return model
    ? `Local draft · ${model} · port ${process.env.EVP_INFERENCE_PORT ?? 11434}`
    : "Local record only";
}
export async function dispatch(id: string, hash: string, key: string) {
  authorize(key);
  const assignment = await edit((s) => {
    const q = s.requests.find((request) => request.id === id);
    if (!q) throw Error("No proposal");
    const receipt = execute(s, id, hash);
    if (q.terms.action !== "assign") return;
    const role = roles.find((item) => item.name === q.terms.recipient);
    if (!role || providerFor(role.name) !== q.terms.provider) throw Error("Provider changed");
    if (q.terms.provider === "Local record only") return;
    q.draft = { state: "running", text: "" };
    return {
      role,
      brief: [
        q.terms.artifact,
        q.terms.criteria && `Acceptance: ${q.terms.criteria}`,
        q.terms.deadline && `Due: ${q.terms.deadline}`,
      ]
        .filter(Boolean)
        .join("\n"),
      receipt,
    };
  });
  if (!assignment) return;
  const { role, brief, receipt } = assignment;
  let text = "";
  try {
    text = (
      await infer(
        role.name,
        `Prepare an internal draft as EVP ${role.name}. ${role.mandate} ${"workflow" in role ? role.workflow : ""} Include uncertainties and next steps. Do not claim to have published or purchased anything.`,
        brief,
      )
    ).text;
  } catch {
    text = "";
  }
  await edit((s) => {
    const q = s.requests.find((r) => r.id === id && r.receipt === receipt);
    if (q?.draft?.state !== "running") return;
    if (q.status !== "executed") q.draft = { state: "discarded", text: "" };
    else q.draft = { state: text ? "ready" : "failed", text };
    log(s, `Draft ${q.draft.state} · ${receipt}`);
    office(s).revision++;
  });
}
