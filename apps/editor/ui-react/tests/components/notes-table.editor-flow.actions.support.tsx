import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import { expect } from "vitest";
import fixturesModule from "../support/fixtures";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";

const { updateNote } = apiModule,
  { makeImage } = fixturesModule,
  {
    NEW_NOTE_ID,
    THIRD_NOTE_ID,
    currentHash,
    note,
    notesState,
    openEditorOn,
    railAddButton,
    renderTable,
    requireElement,
    rowFor,
  } = notesTableEditorFlowSupport,
  openRailAddForm = async function openRailAddForm(
    user: UserEvent,
  ): Promise<void> {
    await screen.findByText("AAAA");
    await user.click(railAddButton());
    await screen.findByLabelText("Denomination");
  },
  editPositionField = async function editPositionField(
    user: UserEvent,
    value: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("textbox", { name: "Current note position" }),
    );
    const input = screen.getByRole("textbox", {
      name: "Current note position",
    });
    await user.type(input, value);
  },
  createNoteFromRail = async function createNoteFromRail(
    user: UserEvent,
    actionName: string,
    content = "NEW",
  ): Promise<void> {
    await screen.findByText("AAAA");
    await user.click(railAddButton());
    await user.type(await screen.findByLabelText("Denomination"), content);
    await user.click(screen.getByRole("button", { name: actionName }));
  },
  setFrontImageNotesDatabase = function setFrontImageNotesDatabase(): void {
    notesState.notes = [
      {
        ...note(1, "AAAA"),
        images: [makeImage({ localPath: "/images/front.jpg" })],
      },
      note(2, "BBBB"),
    ];
  },
  openFrontImagePreviewInEditor = async function openFrontImagePreviewInEditor(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    await openEditorOn(user, "AAAA");
    const trigger = screen.getByRole("button", {
      name: "View Front full image",
    });
    await user.click(trigger);

    expect(screen.getByRole("dialog", { name: "AAAA" })).toBeInTheDocument();

    return trigger;
  },
  renderTableAndOpenEditorOnRow = async function renderTableAndOpenEditorOnRow(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    const row = await rowFor("BBBB");
    row.focus();
    await openEditorOn(user, "BBBB");
    return row;
  },
  focusRowAndOpenChangedEditor = async function focusRowAndOpenChangedEditor(
    user: UserEvent,
    denomination = "BBBB",
  ): Promise<void> {
    renderTable();
    const row = await rowFor(denomination);
    row.focus();
    {
      const field = await openEditorOn(user, denomination);
      await user.type(field, "!");
      act(() => {
        field.blur();
      });
    }
  },
  expectSaveButtonShortcuts = function expectSaveButtonShortcuts(
    save: LockedHTMLElement,
    saveAndClose: LockedHTMLElement,
  ): void {
    expect(save).toHaveClass("button-primary");
    expect(saveAndClose).not.toHaveClass("button-primary");
    expect(save).toHaveAttribute("data-shortcut", "Ctrl+S");
    expect(saveAndClose).toHaveAttribute("data-shortcut", "Ctrl+Shift+S");
    expect(screen.getByRole("button", { name: "Close" })).toHaveAttribute(
      "data-shortcut",
      "Esc",
    );
  },
  expectEditorActionShortcuts = function expectEditorActionShortcuts(
    save: LockedHTMLElement,
  ): void {
    expect(screen.getByRole("button", { name: "Add before" })).toHaveAttribute(
      "data-shortcut",
      "Ctrl+A",
    );
    expect(screen.getByRole("button", { name: "Delete note" })).toHaveAttribute(
      "data-shortcut",
      "Ctrl+D",
    );
    // The hierarchy the reduction settles: Save closes the action row, Add
    // Before sits with the position counter, and Delete stands at the foot of
    // The panel, outside the header.
    expect(
      requireElement(save.closest(".inline-actions"), "inline actions")
        .lastElementChild,
    ).toBe(save);
  },
  expectDeleteActionPlacement = function expectDeleteActionPlacement(): void {
    const deleteNote = screen.getByRole("button", { name: "Delete note" });

    expect(deleteNote.closest(".note-editor-danger-zone")).not.toBeNull();
    expect(deleteNote.closest(".panel-heading")).toBeNull();
  },
  expectEditorActionLayout = function expectEditorActionLayout(): void {
    {
      const save = screen.getByRole("button", { name: "Save" }),
        saveAndClose = screen.getByRole("button", { name: "Save & close" });
      expectSaveButtonShortcuts(save, saveAndClose);
      expectEditorActionShortcuts(save);
    }

    expect(
      screen
        .getByRole("button", { name: "Add before" })
        .closest(".note-editor-position"),
    ).not.toBeNull();

    expectDeleteActionPlacement();
  },
  openRowDeleteDialog = async function openRowDeleteDialog(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
  },
  expectSaveShortcutIgnoredInDeleteDialog =
    async function expectSaveShortcutIgnoredInDeleteDialog(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("button", { name: "Delete note" }));
      {
        const dialog = await screen.findByRole("dialog");

        await user.keyboard("{Control>}s{/Control}");

        expect(updateNote).not.toHaveBeenCalled();
        expect(currentHash()).toContain("edit/2");

        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }
    },
  expectOverlayKeepsKeyboardFocus =
    async function expectOverlayKeepsKeyboardFocus(
      user: UserEvent,
    ): Promise<void> {
      const close = screen.getByRole("button", { name: "Close" });
      close.focus();

      expect(close).toHaveFocus();

      await user.keyboard("/");

      expect(close).toHaveFocus();

      await user.keyboard("e");

      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).toBeNull();
      expect(close).toHaveFocus();
    },
  trackRowFocus = function trackRowFocus(
    row: LockedHTMLElement,
  ): readonly (Element | null)[] {
    const inertAncestors: (Element | null)[] = [],
      nativeFocus = row.focus.bind(row);

    Reflect.set(row, "focus", (options?: Readonly<FocusOptions>) => {
      inertAncestors.push(row.closest("[inert]"));
      nativeFocus(options);
    });

    return inertAncestors;
  },
  expectRealFocus = function expectRealFocus(
    calls: readonly (LockedElement | null)[],
  ): void {
    expect(calls.length).toBeGreaterThan(0);

    for (const inertAncestor of calls) {
      expect(inertAncestor).toBeNull();
    }
  },
  notesTableEditorFlowActionsSupport = {
    NEW_NOTE_ID,
    THIRD_NOTE_ID,
    createNoteFromRail,
    editPositionField,
    expectEditorActionLayout,
    expectOverlayKeepsKeyboardFocus,
    expectRealFocus,
    expectSaveButtonShortcuts,
    expectSaveShortcutIgnoredInDeleteDialog,
    focusRowAndOpenChangedEditor,
    openFrontImagePreviewInEditor,
    openRailAddForm,
    openRowDeleteDialog,
    renderTableAndOpenEditorOnRow,
    setFrontImageNotesDatabase,
    trackRowFocus,
  };

export default notesTableEditorFlowActionsSupport;
