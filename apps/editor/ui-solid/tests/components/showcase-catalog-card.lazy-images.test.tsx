/* oxlint-disable unicorn-js/consistent-arrow-return-style -- Ported showcase code and tests preserve the React layout; this rule records the port baseline. */
import { describe, expect, test } from "vitest";
import { fireEvent, render } from "../support/solid-testing-library";
import ShowcaseCatalogCard from "../../src/components/showcase-catalog-card";
import showcaseHarnessModule from "./showcase-catalog-card-harness";

const { flipCard, note, noteNode, renderNoteCardButton, requireElement } =
    showcaseHarnessModule,
  renderLazyCard = function renderLazyCard(): HTMLElement {
    const card = renderNoteCardButton(),
      cell = requireElement(card.closest(".showcase-cell"));

    fireEvent.mouseEnter(cell);
    return card;
  },
  expectLazyImage = function expectLazyImage(
    card: LockedHTMLElement,
    source: string,
  ): void {
    const images = card.querySelectorAll("img");

    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute("loading", "lazy");
    expect(images[0]).toHaveAttribute("decoding", "async");
    expect(images[0]).toHaveAttribute("src", source);
  },
  frontThenBackScenario =
    async function frontThenBackScenario(): Promise<void> {
      const card = renderLazyCard();

      expectLazyImage(card, "/api/images/notes/101/front.jpg?v=rev-101");

      await flipCard(card);

      expectLazyImage(card, "/api/images/notes/101/back.jpg?v=rev-101");
    },
  fullScanOnlyScenario = function fullScanOnlyScenario(): void {
    const fullOnly = {
        ...note(),
        images: [
          {
            ...note().images[0],
            variant: "full",
          },
        ],
      },
      card = render(() => (
        <ShowcaseCatalogCard node={noteNode(fullOnly)} />
      )).getByRole("button", { name: "Pick 22a · 1917 · 1 leu" });

    expect(card.querySelectorAll("img")).toHaveLength(0);
    expect(card).toHaveTextContent("No image");
  };

describe("showcase catalog card lazy images", () => {
  test("mounts only the visible face and marks images lazy and async", async () => {
    expect.hasAssertions();

    await frontThenBackScenario();
  });

  test("does not pull a full scan when no thumbnail exists", () => {
    expect.hasAssertions();

    fullScanOnlyScenario();
  });
});
