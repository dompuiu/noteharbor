import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import apiModule from "../src/lib/api";
import catalogAssertionsModule from "./app.showcase-catalog.assertions";
import catalogCardActionsModule from "./app.showcase-catalog.card-actions";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogSupportModule from "./app.showcase-catalog.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { replaceCatalogEntryWithNote, updateNote } = apiModule,
  {
    ENTRY_NODE_ID,
    FIRST_ROOT_CHILD_NODE_ID,
    OWNED_NOTE,
    PICKER_NOTE,
    PRESENTATION_NOTE_NODE_ID,
    SEEN_NOTE,
    THIRD_POSITION,
    categoryNode,
    entryNode,
    noteNode,
  } = catalogFixturesModule,
  { expectOnlyOwnedCardVisible } = catalogAssertionsModule,
  {
    clickMarkNotOwnedAndExpectUpdate,
    clickOwnedLabel,
    clickUndoAndExpectRestored,
    expectActionMenuItemsHaveIcons,
    expectOwnedToggleApplied,
    expectUnreplacedShellErrorState,
    openOwnedItemActionsMenu,
    openReplaceNoteDialogForUnseenShell,
    pickReplacementNoteAndApply,
  } = catalogCardActionsModule,
  { openShowcase, setupTest } = catalogSupportModule;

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
  test("the sidebar counts owned over total entries", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await openShowcase(),
        marks = [...container.querySelectorAll(".sidebar-link-mark")];

      expect(marks.map((mark: LockedElement) => mark.textContent)).toContain(
        "3/4",
      );
    });
  });

  test("filters narrow the grid and keep an empty filter calm", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        tree = [
          categoryNode([
            noteNode(FIRST_ROOT_CHILD_NODE_ID, OWNED_NOTE),
            entryNode(
              ENTRY_NODE_ID,
              {
                catalog_number: "25d",
                denomination: "10 lei",
                issue_date: "1921",
              },
              2,
            ),
          ]),
        ];

      await openShowcase(tree);

      await user.click(screen.getByRole("button", { name: /^Owned/ }));

      expectOnlyOwnedCardVisible();

      await user.click(screen.getByRole("button", { name: /^Seen/ }));

      expect(screen.getByText("No seen cards.")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Pick 22a · 1917 · 1 leu" }),
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^All/ }));

      expect(
        screen.getByRole("button", {
          name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
        }),
      ).toBeInTheDocument();
    });
  });

  test("the owned label marks the displayed note not owned and Undo restores it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      await openShowcase();
      await clickOwnedLabel(user);
      await expectOwnedToggleApplied();
      await clickUndoAndExpectRestored(user);
    });
  });

  test("clicking a seen card opens the note instead of marking it owned", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        tree = [
          categoryNode([
            entryNode(ENTRY_NODE_ID, {
              catalog_number: "25d",
              denomination: "10 lei",
              issue_date: "1921",
            }),
            noteNode(PRESENTATION_NOTE_NODE_ID, SEEN_NOTE, 2),
          ]),
        ];
      await openShowcase(tree);

      await user.click(
        screen.getByRole("button", { name: "Pick 24c · 1920 · 5 lei" }),
      );

      expect(updateNote).not.toHaveBeenCalled();
      await expect(
        screen.findByRole("dialog", { name: /5 lei.*Pick 24c/ }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("an unseen shell opens the finder and a picked note replaces it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(replaceCatalogEntryWithNote).mockResolvedValue({
        node: noteNode(ENTRY_NODE_ID, PICKER_NOTE, THIRD_POSITION),
      });
      await openShowcase();

      {
        const dialog = await openReplaceNoteDialogForUnseenShell(user);

        expect(
          within(dialog).getByText("Replace “Pick 25d” with a note"),
        ).toBeInTheDocument();

        await pickReplacementNoteAndApply(user, dialog);

        await waitFor(() => {
          expect(replaceCatalogEntryWithNote).toHaveBeenCalledWith(
            ENTRY_NODE_ID,
            PICKER_NOTE.id,
          );
        });

        await expect(
          screen.findByRole("button", { name: "Pick 25d · 1921 · 10 lei" }),
        ).resolves.toBeInTheDocument();
      }
    });
  });

  test("a reply that leaves the shell is reported instead of toasted as replaced", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      // A server that ignores the conversion answers 200 with the unchanged
      // Shell; the canvas must not claim the shell became a note.
      vi.mocked(replaceCatalogEntryWithNote).mockResolvedValue({
        node: entryNode(
          ENTRY_NODE_ID,
          {
            catalog_number: "25d",
            denomination: "10 lei",
            issue_date: "1921",
          },
          THIRD_POSITION,
        ),
      });
      await openShowcase();

      {
        const dialog = await openReplaceNoteDialogForUnseenShell(user);

        await pickReplacementNoteAndApply(user, dialog);
        await expectUnreplacedShellErrorState();
      }
    });
  });

  test("the item menu offers ownership alongside the item actions, all with icons", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      await openShowcase();

      {
        const menu = await openOwnedItemActionsMenu(user);

        expectActionMenuItemsHaveIcons(menu);
        await clickMarkNotOwnedAndExpectUpdate(user, menu);
      }
    });
  });
});
