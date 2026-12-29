import { describe, expect, test } from "vitest";
import { render, screen } from "../support/solid-testing-library";
import ShowcaseCatalogCard from "../../src/components/showcase-catalog-card";
import showcaseHarnessModule from "./showcase-catalog-card-harness";

const { requireElement, unseenEntry } = showcaseHarnessModule,
  libraryLabelScenario = function libraryLabelScenario(): void {
    render(() => <ShowcaseCatalogCard node={unseenEntry()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      block = requireElement(card.querySelector(".showcase-card-notes"));

    expect(block).toHaveTextContent("Hunt the overprint.");
    expect(block).toHaveAttribute("title", "Hunt the overprint.");
    expect(block.className).toContain("showcase-card-notes--labels");
    expect(block.querySelector(".showcase-card-notes-label")).toHaveTextContent(
      "Note",
    );
  },
  libraryPlacementScenario = function libraryPlacementScenario(): void {
    render(() => <ShowcaseCatalogCard node={unseenEntry()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      block = requireElement(card.querySelector(".showcase-card-notes"));

    // The block is the note card's block: a sibling under the metadata row,
    // Never inside it.
    expect(block.parentElement).toBe(card);
    expect(block.previousElementSibling?.className).toBe(
      "showcase-catalog-meta",
    );
    expect(card).toHaveAccessibleDescription(/Hunt the overprint/);
  },
  railLabelScenario = function railLabelScenario(): void {
    render(() => <ShowcaseCatalogCard layout="rail" node={unseenEntry()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      rail = requireElement(card.querySelector(".showcase-catalog-rail")),
      block = requireElement(rail.querySelector(".showcase-card-notes"));

    expect(block).toHaveTextContent("Hunt the overprint.");
    expect(block.className).toContain("showcase-card-notes--rail");
    expect(block.previousElementSibling?.className).toBe(
      "showcase-catalog-date",
    );
    // The note takes the bottom slot; the empty line is for a bare position.
    expect(rail).not.toHaveTextContent("No specimen recorded yet.");
  };

describe("showcase catalog card placeholder notes", () => {
  test("the library label reads the placeholder's notes in the shared block", () => {
    expect.hasAssertions();

    libraryLabelScenario();
  });

  test("the library notes block sits under the metadata row", () => {
    expect.hasAssertions();

    libraryPlacementScenario();
  });

  test("the auction rail reads the placeholder's notes under the date", () => {
    expect.hasAssertions();

    railLabelScenario();
  });
});
