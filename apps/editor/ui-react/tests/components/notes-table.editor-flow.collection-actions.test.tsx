import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import notesTableEditorFlowActionsSupport from "./notes-table.editor-flow.actions.support";
import notesTableEditorFlowExitSupport from "./notes-table.editor-flow.exit.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    NEW_NOTE_ID,
    THIRD_NOTE_ID,
    currentHash,
    openChangedEditor,
    openEditorOn,
    renderTable,
    setupTest,
  } = notesTableEditorFlowSupport,
  { expectEditorActionLayout, expectSaveShortcutIgnoredInDeleteDialog } =
    notesTableEditorFlowActionsSupport,
  { respondToDialog } = notesTableEditorFlowExitSupport,
  { reorderNotes, updateNote } = apiModule;

vi.mock("../../src/lib/api", async () => {
  const { default: editorFlowMocks } =
    await import("./notes-table.editor-flow.mocks");
  return editorFlowMocks.apiMock;
});

vi.mock("../../src/lib/collections", async () => {
  const { default: editorFlowMocks } =
    await import("./notes-table.editor-flow.mocks");
  return editorFlowMocks.collectionsMock;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.editor-flow.virtualizer");
  return { default: virtualizerModule };
});

describe("the editor's collection actions", () => {
  test("save is the primary action; every editor action shows its shortcut", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "AAAA");
      expectEditorActionLayout();
    });
  });

  test("add before opens create mode ahead of the edited note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.click(screen.getByRole("button", { name: "Add before" }));

      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add & close" }));

      // The new Note landed immediately before BBBB (id 2).
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith(
          [1, NEW_NOTE_ID, 2, THIRD_NOTE_ID],
          1,
        );
      });
    });
  });

  test("delete removes the edited note and closes the editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.click(screen.getByRole("button", { name: "Delete note" }));
      await respondToDialog(user, undefined, "Delete");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(currentHash()).not.toContain("edit");
      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  });

  test("cancelling Delete keeps the note and the editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.click(screen.getByRole("button", { name: "Delete note" }));
      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }

      expect(screen.getByLabelText("Denomination")).toHaveValue("BBBB");
      expect(currentHash()).toContain("edit/2");
    });
  });

  test("ctrl+A opens create mode ahead of the edited note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const field = await openEditorOn(user, "BBBB");

        // Ctrl+A is the add-before shortcut only when no field owns the key.
        act(() => {
          field.blur();
        });
      }
      await user.keyboard("{Control>}a{/Control}");

      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add & close" }));

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith(
          [1, NEW_NOTE_ID, 2, THIRD_NOTE_ID],
          1,
        );
      });
    });
  });

  test("ctrl+D deletes the edited note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.keyboard("{Control>}d{/Control}");

      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(currentHash()).not.toContain("edit");
    });
  });

  test("ctrl+A in a field keeps select-all and does not add a note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.keyboard("{Control>}a{/Control}");

      // Still editing BBBB, not creating a note before it.
      expect(currentHash()).toContain("edit/2");
      expect(screen.getByLabelText("Denomination")).toBeInTheDocument();
    });
  });

  test("the save shortcut is ignored while the delete dialog is open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(updateNote).mockClear();
      const user = userEvent.setup();
      renderTable();
      await openChangedEditor(user, "BBBB");
      await expectSaveShortcutIgnoredInDeleteDialog(user);

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "BBBB!",
      );
    });
  });
});
