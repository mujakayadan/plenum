import { read } from "@/lib/ledger";
import { signal } from "@/lib/monitor";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const [s, info] = await Promise.all([read(), signal()]);
    const status = s.runtime?.halted ? "halted" : !info.online ? "offline" : "ready";
    return Response.json(
      { status },
      { status: status === "ready" ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
