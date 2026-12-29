import { describe, expect, test, vi } from "vitest";
import { render, screen } from "../support/solid-testing-library";
import ShowcaseCategoryTile from "../../src/components/showcase-category-tile";
import userEvent from "@testing-library/user-event";

const closedCardScenario = function closedCardScenario(): void {
    render(() => <ShowcaseCategoryTile onOpen={vi.fn<() => void>()} />);

    const card = screen.getByRole("button", { name: "New category" });

    expect(card).toHaveTextContent("New category");
    expect(card).toHaveTextContent(
      "Reuse a category from the pool or type a new name",
    );
  },
  openDelegationScenario =
    async function openDelegationScenario(): Promise<void> {
      const user = userEvent.setup(),
        onOpen = vi.fn<() => void>();
      render(() => <ShowcaseCategoryTile onOpen={onOpen} />);

      await user.click(screen.getByRole("button", { name: "New category" }));

      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(screen.queryByLabelText("Category name")).not.toBeInTheDocument();
    };

describe("showcase category tile", () => {
  test("the closed card explains the shared category pool", () => {
    expect.hasAssertions();

    closedCardScenario();
  });

  test("delegates opening instead of rendering an inline form", async () => {
    expect.hasAssertions();

    await openDelegationScenario();
  });
});
