export async function discover(search: string) {
  const response = await fetch("http://127.0.0.1:4311/api/catalog", {
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw Error("Agora unavailable");
  const body = await response.json();
  if (body.organization !== (process.env.EVP_ORG ?? "studio"))
    throw Error("Agora organization mismatch");
  return body.listings
    .filter((item: unknown) => JSON.stringify(item).toLowerCase().includes(search.toLowerCase()))
    .slice(0, 30);
}
