/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-add-card test suite mirrors the React scenarios and shares their fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "../support/solid-testing-library";
import ShowcaseAddCard from "../../src/components/showcase-add-card";
import userEvent from "@testing-library/user-event";

const renderAddCard = function renderAddCard(onAdd: () => unknown): void {
    render(() => (
      <ShowcaseAddCard
        onAdd={() => {
          onAdd();
        }}
      />
    ));
  },
  expectAddCardCopy = function expectAddCardCopy(
    card: LockedHTMLElement,
  ): void {
    expect(card).toHaveTextContent("Add a note or placeholder");
    expect(card).toHaveTextContent("Groupings too");
    expect(card).not.toHaveTextContent("level");
  },
  addCardScenario = async function addCardScenario(): Promise<void> {
    const user = userEvent.setup(),
      onAdd = vi.fn();
    renderAddCard(onAdd);

    {
      const card = screen.getByRole("button", {
        name: "Add a note or placeholder",
      });

      expectAddCardCopy(card);
      await user.click(card);
    }

    expect(onAdd).toHaveBeenCalledTimes(1);
  };

describe("showcase add card", () => {
  test("names the things a card adds, not the screen's level", async () => {
    expect.hasAssertions();

    await addCardScenario();
  });
});
