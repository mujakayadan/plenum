"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export default function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const source = new EventSource("/api/events");
    let last = "",
      updated = Date.now();
    function refresh() {
      if (!document.hidden) {
        router.refresh();
        updated = Date.now();
      }
    }
    source.onmessage = (event) => {
      if (last !== event.data) refresh();
      last = event.data;
    };
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(() => {
      if (source.readyState !== EventSource.OPEN || Date.now() - updated >= 60000) refresh();
    }, 15000);
    return () => {
      source.close();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
