import { economics } from "./economics.ts";

const direct = {
  attempts: 1,
  accepted: true,
  reviewSeconds: 60,
  modelCents: 20,
  infrastructureCents: 10,
};
const plenum = { ...direct, reviewSeconds: 10, attempts: 2 };
const row = { id: "one", requester: "team", direct, plenum };
const sample = {
  days: 365,
  hourlyCents: 3600,
  buildCents: 30,
  maintenanceCents: 19,
  cases: [row, { ...row, id: "two" }],
};
it("counts repeat demand and all review and retry costs", () => {
  expect(economics(sample)).toMatchObject({
    direct: { firstPass: 2, perAcceptedCents: 90 },
    plenum: { firstPass: 0, attempts: 4 },
    annualSavingsCents: 50,
    coversCosts: true,
  });
  expect(economics({ ...sample, buildCents: 31 }).coversCosts).toBe(false);
  const failed = { ...row, id: "failed", plenum: { ...plenum, accepted: false } };
  expect(economics({ ...sample, cases: [row, failed] })).toMatchObject({
    plenum: { perAcceptedCents: 80 },
    annualRepeatReports: 0,
    coversCosts: false,
  });
  expect(economics({ ...sample, cases: [failed] }).savingsCents).toBeNull();
});
it("rejects partial or invalid observations", () => {
  for (const cases of [
    [],
    [row, row],
    [{ ...row, direct: null }],
    [{ ...row, plenum: { ...plenum, modelCents: -1 } }],
  ])
    expect(() => economics({ ...sample, cases })).toThrow();
});
