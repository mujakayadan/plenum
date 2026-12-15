function number(value: unknown, limit = 100000000) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > limit)
    throw Error("Expected a bounded nonnegative integer");
  return value;
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Expected a measurement object");
  return value as Record<string, unknown>;
}
function label(value: unknown) {
  if (typeof value !== "string" || !/^[a-z0-9_-]{1,64}$/i.test(value))
    throw Error("Expected an opaque case or requester ID");
  return value;
}
export function economics(input: unknown) {
  const data = object(input);
  const hourly = number(data.hourlyCents, 1000000);
  const fixed = number(data.buildCents) + number(data.maintenanceCents);
  const days = number(data.days, 365);
  if (!days || !Array.isArray(data.cases) || !data.cases.length || data.cases.length > 10000)
    throw Error("Supply 1–10000 paired cases and 1–365 observed days");
  const seen = new Set<string>();
  const rows = data.cases.map((value) => {
    const row = object(value);
    const id = label(row.id);
    if (seen.has(id)) throw Error("Duplicate case");
    seen.add(id);
    return { row, requester: label(row.requester) };
  });
  function arm(key: "direct" | "plenum") {
    let total = 0,
      accepted = 0,
      firstPass = 0,
      attempts = 0;
    const users = new Set<string>();
    for (const { row, requester } of rows) {
      const item = object(row[key]);
      const count = number(item.attempts, 100);
      if (!count || typeof item.accepted !== "boolean")
        throw Error("Supply attempts and acceptance for each arm");
      attempts += count;
      total +=
        number(item.modelCents) +
        number(item.infrastructureCents) +
        (number(item.reviewSeconds, 604800) * hourly) / 3600;
      if (item.accepted) {
        accepted++;
        if (count === 1) firstPass++;
        users.add(requester);
      }
    }
    return {
      accepted,
      firstPass,
      attempts,
      repeatReports: accepted - users.size,
      totalCents: Math.round(total),
      perAcceptedCents: accepted ? Math.round(total / accepted) : null,
    };
  }
  const direct = arm("direct"),
    plenum = arm("plenum");
  const savings =
    direct.perAcceptedCents === null || plenum.perAcceptedCents === null
      ? null
      : direct.perAcceptedCents - plenum.perAcceptedCents;
  const volume = Math.floor((plenum.repeatReports * 365) / days);
  const annual = savings === null ? null : savings * volume;
  if (annual !== null && !Number.isSafeInteger(annual)) throw Error("Projection out of range");
  return {
    cases: rows.length,
    direct,
    plenum,
    savingsCents: savings,
    annualRepeatReports: volume,
    annualSavingsCents: annual,
    fixedCents: fixed,
    coversCosts: annual !== null && annual > fixed,
  };
}
