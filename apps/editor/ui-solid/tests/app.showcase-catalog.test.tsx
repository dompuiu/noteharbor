import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, within } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogPresentationSupportModule from "./app.showcase-catalog.presentation.support";
import catalogSupportModule from "./app.showcase-catalog.support";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { updateNote } = apiModule,
  { makeTag } = fixturesModule,
  {
    OWNED_NOTE,
    PRESENTATION_NOTE_NODE_ID,
    SEEN_NOTE_ID,
    categoryNode,
    noteNode,
    presentationOnlyTree,
  } = catalogFixturesModule,
  {
    expectFullToolbarAndFilters,
    expectPresentationOnlyCards,
    expectPresentationOnlyFilterControls,
  } = catalogPresentationSupportModule,
  { noteCard, openShowcase, setupTest, summary } = catalogSupportModule,
  fullViewToolbarWithout =
    async function fullViewToolbarWithout(): Promise<void> {
      const { container } = await openShowcase(presentationOnlyTree());

      expectFullToolbarAndFilters(container);
      expectPresentationOnlyFilterControls();
      expectPresentationOnlyCards(container);
    },
  filtersNoteCardsOwnership =
    async function filtersNoteCardsOwnership(): Promise<void> {
      const user = userEvent.setup();
      await openShowcase(presentationOnlyTree());

      await user.click(screen.getByRole("button", { name: "Owned (1)" }));

      expect(noteCard("Pick 22a · 1917 · 1 leu")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Pick 24c · 1920 · 5 lei" }),
      ).not.toBeInTheDocument();
    },
  expectCatalogLabelsLayout = function expectCatalogLabelsLayout(
    container: LockedHTMLElement,
  ): void {
    expect(
      container.querySelector(".showcase-card--catalog.showcase-card--labels"),
    ).not.toBeNull();
  },
  switchToAuctionRail = async function switchToAuctionRail(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      within(screen.getByRole("group", { name: "Card layout" })).getByRole(
        "radio",
        { name: "Auction rail" },
      ),
    );
  },
  expectCatalogRailLayout = function expectCatalogRailLayout(
    container: LockedHTMLElement,
  ): void {
    expect(screen.getAllByTestId("showcase-grid")[0]).toHaveAttribute(
      "data-catalog-layout",
      "rail",
    );
    expect(
      container.querySelector(".showcase-card--catalog.showcase-card--rail"),
    ).not.toBeNull();
    expect(noteCard("Pick 22a · 1917 · 1 leu")).toBeInTheDocument();
  },
  switchesNoteCardsBetween =
    async function switchesNoteCardsBetween(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await openShowcase(presentationOnlyTree());
      expectCatalogLabelsLayout(container);
      await switchToAuctionRail(user);
      expectCatalogRailLayout(container);
    },
  presentationNoteSFooter =
    async function presentationNoteSFooter(): Promise<void> {
      const user = userEvent.setup();
      await openShowcase(presentationOnlyTree());

      await user.click(
        noteCard("Pick 24c · 1920 · 5 lei is seen. Mark as owned"),
      );

      expect(updateNote).toHaveBeenCalledWith(
        SEEN_NOTE_ID,
        expect.objectContaining({ owned: true }),
        1,
      );
    },
  completePresentationShowcaseWears =
    async function completePresentationShowcaseWears(): Promise<void> {
      const { container } = await openShowcase([
        categoryNode([noteNode(PRESENTATION_NOTE_NODE_ID, OWNED_NOTE)]),
      ]);

      expect(summary(container)).toHaveTextContent("Complete");
    },
  readsNoteTextCard = async function readsNoteTextCard(): Promise<void> {
    const detailed = {
        ...OWNED_NOTE,
        notes: "A printer's mark in the margin.",
        tags: [makeTag({ name: "margin" })],
      },
      { container } = await openShowcase([
        categoryNode([noteNode(PRESENTATION_NOTE_NODE_ID, detailed)]),
      ]);

    expect(
      container.querySelector(".showcase-card-notes-text"),
    ).toHaveTextContent("A printer's mark in the margin.");
    // The card is the catalog card: no info icon and no `i` tooltip.
    expect(container.querySelector(".showcase-card-info")).toBeNull();

    fireEvent.keyDown(noteCard("Pick 22a · 1917 · 1 leu"), { key: "i" });

    expect(container.querySelector(".showcase-card-tooltip")).toBeNull();
  },
  registerPresentationOnlyShowcaseA =
    function registerPresentationOnlyShowcaseA(): void {
      test("keeps the full view toolbar without placeholders", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, fullViewToolbarWithout);
      });

      test("filters note cards by ownership", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, filtersNoteCardsOwnership);
      });

      test("switches the note cards between the two layouts", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, switchesNoteCardsBetween);
      });
    },
  registerPresentationOnlyShowcaseB =
    function registerPresentationOnlyShowcaseB(): void {
      test("a presentation note's footer toggles ownership", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, presentationNoteSFooter);
      });

      test("a complete presentation showcase wears the Complete chip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, completePresentationShowcaseWears);
      });

      test("reads the note text on the card, with no info tooltip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, readsNoteTextCard);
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

describe("a presentation-only showcase", () => {
  registerPresentationOnlyShowcaseA();
  registerPresentationOnlyShowcaseB();
});
