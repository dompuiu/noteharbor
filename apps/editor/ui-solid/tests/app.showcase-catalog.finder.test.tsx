import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import catalogCardActionsModule from "./app.showcase-catalog.card-actions";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogSupportModule from "./app.showcase-catalog.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
    FIRST_ROOT_CHILD_NODE_ID,
    OWNED_NOTE,
    PRESENTATION_NOTE_NODE_ID,
    SEEN_NOTE,
    catalogTree,
    categoryNode,
    entryNode,
    noteNode,
  } = catalogFixturesModule,
  {
    clickSeenLeafAndExpectUpdate,
    expectSeenLeafManagerMenuState,
    openOwnedSlideshowAndCheckNotes,
  } = catalogCardActionsModule,
  { expectNoteEditorOpen, openShowcase, setupTest, summary } =
    catalogSupportModule,
  openEditNoteFrom22aActions = async function openEditNoteFrom22aActions(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: /^Actions for .*22a/ }),
    );
    const menu = screen.getByRole("menu", {
      name: /^Actions for .*22a/,
    });
    await user.click(
      within(menu).getByRole("menuitem", { name: "Edit note…" }),
    );
  },
  itemMenuEditsDisplayed =
    async function itemMenuEditsDisplayed(): Promise<void> {
      const user = userEvent.setup();
      await openShowcase();
      await openEditNoteFrom22aActions(user);

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toBeInTheDocument();

      expectNoteEditorOpen();

      expect(screen.getByTestId("hash")).toHaveTextContent("#edit/101");
    },
  reloadReopensCatalogEntry =
    async function reloadReopensCatalogEntry(): Promise<void> {
      await openShowcase(catalogTree(), "#edit/101");

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toBeInTheDocument();

      expectNoteEditorOpen();
    },
  slideshowListsOnlyOwned =
    async function slideshowListsOnlyOwned(): Promise<void> {
      const user = userEvent.setup();

      await openShowcase();
      await openOwnedSlideshowAndCheckNotes(user);
      await waitFor(() => {
        expect(
          screen.queryByRole("dialog", { name: "1 leu" }),
        ).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Pick 22a · 1917 · 1 leu" }),
        ).toHaveFocus();
      });
    },
  completeCatalogWearsComplete =
    async function completeCatalogWearsComplete(): Promise<void> {
      const tree = [
          categoryNode([noteNode(FIRST_ROOT_CHILD_NODE_ID, OWNED_NOTE)]),
        ],
        { container } = await openShowcase(tree);

      expect(summary(container)).toHaveTextContent("Complete");
    },
  noteLeafCatalogGets = async function noteLeafCatalogGets(): Promise<void> {
    const user = userEvent.setup(),
      tree = [
        categoryNode([
          entryNode(FIRST_ROOT_CHILD_NODE_ID, { catalog_number: "22a" }),
          noteNode(PRESENTATION_NOTE_NODE_ID, SEEN_NOTE, 2),
        ]),
      ];

    await openShowcase(tree);

    await clickSeenLeafAndExpectUpdate(user);
    await expectSeenLeafManagerMenuState(user);
  },
  registerCatalogChecklistA = function registerCatalogChecklistA(): void {
    test("the item menu edits the displayed note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, itemMenuEditsDisplayed);
    });

    test("a reload reopens the catalog entry's note editor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, reloadReopensCatalogEntry);
    });

    test("slideshow lists only owned notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, slideshowListsOnlyOwned);
    });
  },
  registerCatalogChecklistB = function registerCatalogChecklistB(): void {
    test("a complete catalog wears the Complete chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, completeCatalogWearsComplete);
    });

    test("a note leaf in a catalog gets the state treatment but no manager", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, noteLeafCatalogGets);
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
