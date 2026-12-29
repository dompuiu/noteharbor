/* oxlint-disable eslint/sort-imports -- The app showcase-catalog checklist-cards test suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { fireEvent, screen } from "./support/solid-testing-library";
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
  { openShowcase, requireElement, setupTest } = catalogSupportModule,
  paintsThreeCardStates =
    async function paintsThreeCardStates(): Promise<void> {
      const { container } = await openShowcase();

      expectCatalogChips();
      expectCatalogMeterAndSummary(container);
      expectOwnedAndSeenCardStates(container);
      expectNoOwnedActionRow(container);
      expectCompactCatalogIdentity(container);
    },
  makeFlipNote = function makeFlipNote(
    id: number,
    overrides: Readonly<{
      readonly catalog_number: string;
      readonly denomination: string;
      readonly issue_date: string;
    }>,
  ): ReturnType<typeof note> {
    return note(id, {
      ...overrides,
      images: [FRONT(id), BACK(id)],
    });
  },
  openFlipShowcase = async function openFlipShowcase(): Promise<void> {
    const first = makeFlipNote(CATALOG_26_NOTE_ID, {
        catalog_number: "26a",
        denomination: "2 lei",
        issue_date: "1922",
      }),
      second = makeFlipNote(CATALOG_27_NOTE_ID, {
        catalog_number: "27a",
        denomination: "3 lei",
        issue_date: "1923",
      });
    await openShowcase([
      categoryNode([
        noteNode(PRESENTATION_NOTE_NODE_ID, first),
        noteNode(SECOND_PRESENTATION_NODE_ID, second, 2),
      ]),
    ]);
  },
  expectFirstFlipCardFocused =
    async function expectFirstFlipCardFocused(): Promise<void> {
      const card = await screen.findByRole("button", {
        name: /^Pick 26a · 1922 · 2 lei$/,
      });
      act(() => {
        card.focus();
      });
      fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

      expect(card).toHaveAttribute("aria-pressed", "true");
      expect(card).toHaveFocus();
    },
  flipChordFlipsWithout =
    async function flipChordFlipsWithout(): Promise<void> {
      await openFlipShowcase();
      await expectFirstFlipCardFocused();

      expect(
        screen.getByRole("button", { name: /^Pick 27a · 1923 · 3 lei$/ }),
      ).not.toHaveFocus();
    },
  firstCatalogCode = function firstCatalogCode(
    container: LockedHTMLElement,
  ): Element | null {
    return container.querySelector(".showcase-catalog-code");
  },
  catalogGrid = function catalogGrid(
    container: LockedHTMLElement,
  ): HTMLElement {
    return requireElement(
      container.querySelector<HTMLElement>("[data-testid='showcase-grid']"),
    );
  },
  expectCompactCatalogCodeAtSize = function expectCompactCatalogCodeAtSize(
    container: LockedHTMLElement,
    minWidth: string,
  ): void {
    expect(firstCatalogCode(container)).toHaveTextContent("P22a");
    expect(
      catalogGrid(container).style.getPropertyValue("--showcase-card-min"),
    ).toBe(minWidth);
  },
  compactCatalogCodeDefault =
    async function compactCatalogCodeDefault(): Promise<void> {
      const { container } = await openShowcase();
      expectCompactCatalogCodeAtSize(container, "200px");
    },
  compactCatalogCodeAcross =
    async function compactCatalogCodeAcross(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await openShowcase();

      await user.click(screen.getByRole("radio", { name: "Large" }));
      expectCompactCatalogCodeAtSize(container, "480px");
      await user.click(screen.getByRole("radio", { name: "Medium" }));
      expectCompactCatalogCodeAtSize(container, "320px");
    },
  registerCatalogChecklistA = function registerCatalogChecklistA(): void {
    test("paints the three card states and the header counts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, paintsThreeCardStates);
    });

    test("the flip chord flips without moving card focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, flipChordFlipsWithout);
    });

    test("keeps the compact catalog code at the default photo size", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, compactCatalogCodeDefault);
    });
  },
  registerCatalogChecklistB = function registerCatalogChecklistB(): void {
    test("keeps the compact catalog code across Large and Medium photo sizes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, compactCatalogCodeAcross);
    });
  };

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
  registerCatalogChecklistA();
  registerCatalogChecklistB();
});
