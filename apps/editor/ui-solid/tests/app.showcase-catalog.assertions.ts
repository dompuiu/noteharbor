import { screen, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import catalogSupportModule from "./app.showcase-catalog.support";
import { expect } from "vitest";

interface CatalogCardControls {
  readonly card: HTMLElement;
  readonly ownership: HTMLElement;
  readonly trigger: HTMLElement;
}

const { requireElement, summary } = catalogSupportModule,
  findCatalogCardControls = function findCatalogCardControls(
    container: LockedHTMLElement,
  ): CatalogCardControls {
    const cell = requireElement(
      container.querySelector<HTMLElement>(
        '.showcase-reorder-cell:has(.showcase-catalog-cell[data-showcase-node-id="30"])',
      ),
    );
    return {
      card: within(cell).getByRole("button", {
        name: /^Pick 22a · 1917 · 1 leu$/,
      }),
      ownership: within(cell).getByRole("button", {
        name: /is owned\. Mark as not owned/,
      }),
      trigger: within(cell).getByRole("button", { name: /^Actions for / }),
    };
  },
  expectCatalogCardTabPath = async function expectCatalogCardTabPath(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    const { card, ownership, trigger } = findCatalogCardControls(container);

    card.focus();

    expect(card).toHaveFocus();

    await user.tab();

    expect(trigger).toHaveFocus();

    await user.tab();

    expect(ownership).toHaveFocus();
  },
  expectSubgroupChipCounts =
    async function expectSubgroupChipCounts(): Promise<void> {
      // Drilled into Sub the same chips count the two owned cards and the one
      // Unseen position under it, so the numbers agree with the grid.
      await expect(
        screen.findByRole("button", { name: "All (3)" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Owned (2)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Seen (0)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Unseen (1)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("progressbar", { name: "Owned cards" }),
      ).toHaveAttribute("aria-valuemax", "3");
    },
  expectCatalogChips = function expectCatalogChips(): void {
    // The filter chips are the one place the three counts appear; the rail
    // Beside them adds only the owned share.
    expect(screen.getByRole("button", { name: "All (4)" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Owned (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Seen (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Unseen (1)" }),
    ).toBeInTheDocument();
  },
  expectCatalogMeterAndSummary = function expectCatalogMeterAndSummary(
    container: LockedHTMLElement,
  ): void {
    expect(
      screen.getByRole("progressbar", { name: "Owned cards" }),
    ).toHaveAttribute("aria-valuenow", "2");
    expect(
      screen.getByRole("progressbar", { name: "Owned cards" }),
    ).toHaveAttribute("aria-valuemax", "4");
    expect(summary(container)).toHaveTextContent("50%");
    // Owned: the note's photo and the OWNED state label.
    expect(
      screen.getByRole("button", { name: "Pick 22a · 1917 · 1 leu" }),
    ).toBeInTheDocument();
  },
  expectOwnedAndSeenCardStates = function expectOwnedAndSeenCardStates(
    container: LockedHTMLElement,
  ): void {
    expect(
      screen.getByRole("button", {
        name: "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
      }),
    ).toHaveTextContent("Owned");
    // Seen: the same photo (no dimming) and the same label treatment.
    expect(
      screen.getByRole("button", {
        name: "Pick 24c · 1920 · 5 lei is seen. Mark as owned",
      }),
    ).toHaveTextContent("Seen");
    expect(
      container.querySelector(".showcase-card-state--seen"),
    ).not.toBeNull();
    expect(container.querySelector(".showcase-card-image--seen")).toBeNull();
  },
  expectNoOwnedActionRow = function expectNoOwnedActionRow(
    container: LockedHTMLElement,
  ): void {
    // Both labels carry the state; the card no longer paints an action row.
    expect(container.querySelector(".showcase-catalog-foot")).toBeNull();
    expect(screen.queryByText("Mark owned")).not.toBeInTheDocument();
    expect(screen.queryByText(/Add notes/)).not.toBeInTheDocument();
  },
  expectCompactCatalogCodes = function expectCompactCatalogCodes(
    container: LockedHTMLElement,
  ): void {
    expect(
      [...container.querySelectorAll(".showcase-catalog-code")].map(
        (code: LockedElement) => code.textContent,
      ),
    ).toStrictEqual(["P22a", "P23b", "P24c", "P25d"]);
  },
  expectCompactCatalogLines = function expectCompactCatalogLines(
    container: LockedHTMLElement,
  ): void {
    expect(
      [...container.querySelectorAll(".showcase-catalog-line")].map(
        (line: LockedElement) => line.textContent,
      ),
    ).toStrictEqual([
      "1 leu · 1917",
      "2 lei · 1919",
      "5 lei · 1920",
      "10 lei · 1921",
    ]);
  },
  expectCompactCatalogIdentity = function expectCompactCatalogIdentity(
    container: LockedHTMLElement,
  ): void {
    expectCompactCatalogCodes(container);
    expectCompactCatalogLines(container);

    expect(
      container.querySelector(
        ":scope .showcase-catalog-cell .showcase-card-caption",
      ),
    ).toBeNull();

    expect(
      screen.getByRole("button", {
        name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
      }),
    ).toBeInTheDocument();
  },
  expectOnlyOwnedCardVisible = function expectOnlyOwnedCardVisible(): void {
    expect(
      screen.getByRole("button", { name: "Pick 22a · 1917 · 1 leu" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
      }),
    ).not.toBeInTheDocument();
  },
  catalogAssertions = {
    expectCatalogCardTabPath,
    expectCatalogChips,
    expectCatalogMeterAndSummary,
    expectCompactCatalogIdentity,
    expectNoOwnedActionRow,
    expectOnlyOwnedCardVisible,
    expectOwnedAndSeenCardStates,
    expectSubgroupChipCounts,
  };

export default catalogAssertions;
