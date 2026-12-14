import { signal } from "@/lib/monitor";
export const dynamic = "force-dynamic";
let cached: ReturnType<typeof signal> | undefined;
let next = 0;
function sample() {
  if (!cached || Date.now() >= next) {
    next = Date.now() + 900;
    cached = signal();
  }
  return cached;
}
export function GET(request: Request) {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  function stop() {
    closed = true;
    clearTimeout(timer);
    request.signal.removeEventListener("abort", stop);
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let last = "",
        ticks = 0;
      request.signal.addEventListener("abort", stop, { once: true });
      async function poll() {
        try {
          const { revision, online } = await sample();
          if (closed) return;
          const data = JSON.stringify([revision, online]);
          if (last !== data || ticks % 15 === 0)
            controller.enqueue(encoder.encode(data === last ? ": pulse\n\n" : `data: ${data}\n\n`));
          last = data;
          if (++ticks >= 120) {
            stop();
            controller.close();
            return;
          }
          timer = setTimeout(poll, 1000);
        } catch {
          if (!closed) {
            stop();
            controller.close();
          }
        }
      }
      void poll();
    },
    cancel: stop,
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
