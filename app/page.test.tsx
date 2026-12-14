import { render, screen } from "@testing-library/react";
import Home from "./page";

vi.mock("@/lib/ledger", () => ({
  read: async () => ({ events: [], requests: [] }),
  org: () => "test",
}));
vi.mock("./refresh", () => ({ default: () => null }));
it("shows a read-only cabinet", async () => {
  const { container } = render(await Home());
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Observatory");
  expect(container.querySelector("form,button,input")).toBeNull();
  expect(container.textContent).toContain("HR");
});
