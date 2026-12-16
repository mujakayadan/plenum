import { fireEvent, render, screen } from "@testing-library/react";
import ActionList from "./action-list";

it("prepares a review command for selected proposals only", () => {
  const item = {
    id: "example",
    owner: "Marketing",
    source: "case",
    origin: "meeting" as const,
    deliverable: "Write a demo",
    context: "Low visibility",
    criteria: "Show one first task",
    days: 3,
    priority: 1,
    created: "2026-01-01",
    state: "proposed",
    assignment: undefined,
    receipt: undefined,
    deadline: undefined,
  };
  render(<ActionList items={[item, { ...item, id: "completed", state: "ready" }]} />);
  expect(screen.queryByText(/op=swarm/)).toBeNull();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(
    screen.getByText("pnpm run evp review op=swarm executor=local tasks=example"),
  ).toBeDefined();
  fireEvent.change(screen.getByLabelText("Draft executor"), { target: { value: "codex" } });
  expect(
    screen.getByText("pnpm run evp review op=swarm executor=codex tasks=example"),
  ).toBeDefined();
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "ready" } });
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByText(/op=swarm/)).toBeNull();
});
