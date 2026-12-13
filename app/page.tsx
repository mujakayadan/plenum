import { greeting } from "@/lib/greeting";

export default function Home() {
  return (
    <main>
      <h1>{greeting("Plenum")}</h1>
      <p>Edit app/page.tsx to get started.</p>
    </main>
  );
}
