import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import catalogAssertionsModule from "./app.showcase-catalog.assertions";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogSupportModule from "./app.showcase-catalog.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
    BACK,
    CATALOG_26_NOTE_ID,
    CATALOG_27_NOTE_ID,
    FRONT,
    PRESENTATION_NOTE_NODE_ID,
    SECOND_PRESENTATION_NODE_ID,
    categoryNode,
    note,
    noteNode,
  } = catalogFixturesModule,
  {
    expectCatalogChips,
    expectCatalogMeterAndSummary,
    expectCompactCatalogIdentity,
    expectNoOwnedActionRow,
    expectOwnedAndSeenCardStates,
  } = catalogAssertionsModule,
  { openShowcase, requireElement, setupTest } = catalogSupportModule;

// The catalog checklist tests drive the real shell (sidebar + routes) with the
// Web API mocked. The other screens are stubbed so the assertions land on the
// Showcase canvas, the ownership menu, the finder, and Slideshow.
vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-catalog.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.noteEditForm;
});

describe("the catalog checklist", () => {
  test("paints the three card states and the header counts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await openShowcase();

      expectCatalogChips();
      expectCatalogMeterAndSummary(container);
      expectOwnedAndSeenCardStates(container);
      expectNoOwnedActionRow(container);
      expectCompactCatalogIdentity(container);
    });
  });

  test("the flip chord flips without moving card focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const first = note(CATALOG_26_NOTE_ID, {
          catalog_number: "26a",
          denomination: "2 lei",
          images: [FRONT(CATALOG_26_NOTE_ID), BACK(CATALOG_26_NOTE_ID)],
          issue_date: "1922",
        }),
        second = note(CATALOG_27_NOTE_ID, {
          catalog_number: "27a",
          denomination: "3 lei",
          images: [FRONT(CATALOG_27_NOTE_ID), BACK(CATALOG_27_NOTE_ID)],
          issue_date: "1923",
        });
      await openShowcase([
        categoryNode([
          noteNode(PRESENTATION_NOTE_NODE_ID, first),
          noteNode(SECOND_PRESENTATION_NODE_ID, second, 2),
        ]),
      ]);

      {
        const card = await screen.findByRole("button", {
          name: /^Pick 26a · 1922 · 2 lei$/,
        });
        act(() => {
          card.focus();
        });

        fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

        expect(card).toHaveAttribute("aria-pressed", "true");
        expect(card).toHaveFocus();
      }

      expect(
        screen.getByRole("button", { name: /^Pick 27a · 1923 · 3 lei$/ }),
      ).not.toHaveFocus();
    });
  });

  test("keeps the compact catalog code at the default photo size", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await openShowcase(),
        firstCode = (): Element | null =>
          container.querySelector(".showcase-catalog-code"),
        grid = (): HTMLElement => {
          const returnValue = requireElement(
            container.querySelector<HTMLElement>(
              "[data-testid='showcase-grid']",
            ),
          );
          return returnValue;
        };

      expect(firstCode()).toHaveTextContent("P22a");
      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "200px",
      );
    });
  });

  test("keeps the compact catalog code across Large and Medium photo sizes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await openShowcase(),
        firstCode = (): Element | null =>
          container.querySelector(".showcase-catalog-code"),
        grid = (): HTMLElement => {
          const returnValue = requireElement(
            container.querySelector<HTMLElement>(
              "[data-testid='showcase-grid']",
            ),
          );
          return returnValue;
        };

      await user.click(screen.getByRole("radio", { name: "Large" }));

      expect(firstCode()).toHaveTextContent("P22a");
      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "480px",
      );

      await user.click(screen.getByRole("radio", { name: "Medium" }));

      expect(firstCode()).toHaveTextContent("P22a");
      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "320px",
      );
    });
  });
});
