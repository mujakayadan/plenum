import { dispatch, providerFor } from "@/lib/dispatch";
import { BudgetError, postEntry, usd } from "@/lib/finance";
import { authorize, decide } from "@/lib/gate";
import { edit, field, local, log, propose } from "@/lib/ledger";
import { convene, office } from "@/lib/meet";
import { proposeResearch } from "@/lib/research";
export async function POST(request: Request) {
  if (!local(request, 4310)) return new Response(null, { status: 403 });
  try {
    const f = await request.formData(),
      op = field(f, "op");
    if (op === "finance") {
      try {
        authorize(field(f, "key"));
        await edit((s) => {
          postEntry(s, f);
          office(s).revision++;
        });
        return Response.redirect("http://127.0.0.1:4310/finance", 303);
      } catch {
        return Response.redirect("http://127.0.0.1:4310/finance?error=1", 303);
      }
    }
    if (op === "research") {
      try {
        await proposeResearch(f);
        return Response.redirect("http://127.0.0.1:4310/#decisions", 303);
      } catch {
        return Response.redirect("http://127.0.0.1:4310/?error=research", 303);
      }
    } else if (op === "execute")
      await dispatch(field(f, "id"), field(f, "digest"), field(f, "key"));
    else if (op === "meet") {
      const mode = field(f, "mode");
      if (mode !== "simulation") authorize(field(f, "key"));
      const seats = f.getAll("seat").map(String);
      await convene(
        field(f, "brief", 1800),
        mode,
        false,
        undefined,
        f.has("selectSeats") ? seats : undefined,
      );
    } else
      await edit((s) => {
        const c = office(s);
        if (op === "propose") {
          propose(s, {
            action: "assign",
            recipient: field(f, "owner"),
            provider: providerFor(field(f, "owner")),
            artifact: field(f, "draft", 1800),
            cents: usd(f),
          });
        } else if (op === "settings") {
          authorize(field(f, "key"));
          const schedule = field(f, "schedule");
          if (!["off", "daily", "weekly"].includes(schedule)) throw Error();
          c.schedule = schedule;
          c.preferences = String(f.get("preferences") ?? "").slice(0, 1500);
          log(s, "Updated organization settings");
        } else if (op === "outcome" || op === "pause") {
          authorize(field(f, "key"));
          const meeting = c.meetings.find((m) => m.id === field(f, "id"));
          if (!meeting) throw Error();
          if (op === "pause" && meeting.status === "collecting") meeting.status = "paused";
          else if (op === "outcome" && !meeting.outcome && meeting.status === "complete")
            meeting.outcome = field(f, "result", 1600);
          else throw Error();
          log(s, `${op} · ${meeting.id}`);
        } else {
          const id = field(f, "id"),
            hash = field(f, "digest");
          decide(s, id, hash, op, field(f, "key"));
          return;
        }
        if (op !== "propose") c.revision++;
      });
    return Response.redirect("http://127.0.0.1:4310/", 303);
  } catch (error) {
    if (error instanceof BudgetError)
      return Response.redirect("http://127.0.0.1:4310/?error=budget", 303);
    return Response.redirect("http://127.0.0.1:4310/?error=1", 303);
  }
}
