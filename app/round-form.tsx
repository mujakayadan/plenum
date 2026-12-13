"use client";
import { type ReactNode, useState } from "react";
export default function RoundForm({ children }: { children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <form
      action="/api/office"
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new URLSearchParams();
        new FormData(e.currentTarget).forEach((value, key) => {
          data.append(key, String(value));
        });
        if (data.getAll("seat").length < 2) {
          setFailed(true);
          return;
        }
        setBusy(true);
        setFailed(false);
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        window.scrollTo({ top: 0, behavior: "smooth" });
        try {
          const res = await fetch("/api/office", { method: "POST", body: data });
          if (!res.ok || new URL(res.url).searchParams.has("error")) throw Error();
          window.location.assign("/");
        } catch {
          setBusy(false);
          setFailed(true);
        }
      }}
    >
      {children}
      {failed && (
        <p role="alert" className="error">
          Check the selected seats, director key, active meeting, provider and hosted consent.
        </p>
      )}
      <input name="op" type="hidden" value="meet" />
      <button type="submit" disabled={busy}>
        {busy ? "Collecting positions…" : "Start meeting →"}
      </button>
    </form>
  );
}
