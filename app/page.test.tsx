import { render, screen } from "@testing-library/react";
import Home from "./page";

vi.mock("@/lib/ledger", () => ({
  read: async () => ({ events: [], requests: [] }),
  org: () => "test",
}));
vi.mock("./refresh", () => ({ default: () => null }));
it("shows the workspace", async () => {
  render(await Home({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("checkbox", { name: "R&D", hidden: true })).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "Finance", hidden: true })).toBeTruthy();
  for (const name of ["Product", "Engineering", "Operations"])
    expect(screen.getByRole("checkbox", { name, hidden: true })).toBeTruthy();
  expect(screen.queryByRole("checkbox", { name: "Creative", hidden: true })).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Executive forum");
});
