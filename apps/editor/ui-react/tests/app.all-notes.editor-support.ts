import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";
import renderSupportModule from "./app.all-notes.render";

const { renderAllNotes } = renderSupportModule,
  openSlideshowEditor = async function openSlideshowEditor(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderAllNotes();
    await screen.findByText("Fr. 2300");
    await user.click(screen.getByText("1 Leu"));
    await user.click(screen.getByRole("button", { name: "Edit note" }));

    return screen.findByText("Note editor screen");
  },
  clickEditorButton = async function clickEditorButton(
    user: UserEvent,
    editor: LockedHTMLElement,
    name: string,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(editor)).getByRole("button", {
        name,
      }),
    );
  },
  reopenEditorAndPressEscape = async function reopenEditorAndPressEscape(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    const reopened = await screen.findByText("Note editor screen");
    within(reopened).getByRole("button", { name: "Close" }).focus();
    await user.keyboard("{Escape}");
  },
  expectDirtyDialogShown = function expectDirtyDialogShown(
    dialog: LockedHTMLElement,
  ): void {
    const content = within(domTypeGuards.requireHTMLElement(dialog));

    expect(content.getByText("Your changes will be lost.")).toBeInTheDocument();
    expect(screen.getByText("Note editor screen")).toHaveAttribute(
      "data-shortcuts-disabled",
      "true",
    );
  },
  openDirtyCloseDialogAndKeepEditing =
    async function openDirtyCloseDialogAndKeepEditing(
      user: UserEvent,
      editor: LockedHTMLElement,
    ): Promise<void> {
      await clickEditorButton(user, editor, "Mark dirty");
      await clickEditorButton(user, editor, "Close");
      const dialog = await screen.findByRole("dialog", {
        name: "Discard changes?",
      });
      expectDirtyDialogShown(dialog);

      await user.click(
        within(dialog).getByRole("button", { name: "Keep editing" }),
      );
    },
  closeDirtyEditorAndDiscard = async function closeDirtyEditorAndDiscard(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      within(screen.getByText("Note editor screen")).getByRole("button", {
        name: "Close",
      }),
    );
    const secondDialog = await screen.findByRole("dialog", {
      name: "Discard changes?",
    });
    await user.click(
      within(secondDialog).getByRole("button", { name: "Discard" }),
    );
  },
  assertPreviewConsumesEscapeBeforeClosing =
    async function assertPreviewConsumesEscapeBeforeClosing(
      user: UserEvent,
      editor: LockedHTMLElement,
    ): Promise<void> {
      await clickEditorButton(user, editor, "Preview open");
      await user.keyboard("{Escape}");

      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();

      await clickEditorButton(user, editor, "Preview close");
      await user.keyboard("{Escape}");

      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    },
  reopenAndAssertMenuConsumesEscape =
    async function reopenAndAssertMenuConsumesEscape(
      user: UserEvent,
    ): Promise<HTMLElement> {
      await user.click(screen.getByRole("button", { name: "Edit note" }));
      const reopened = await screen.findByText("Note editor screen");
      await user.click(
        within(reopened).getByRole("button", { name: "Pick option" }),
      );
      await user.keyboard("{Escape}");

      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();

      return reopened;
    },
  assertFocusedTitleConsumesEscape =
    async function assertFocusedTitleConsumesEscape(
      user: UserEvent,
      reopened: LockedHTMLElement,
    ): Promise<void> {
      const titleField = within(
        domTypeGuards.requireHTMLElement(reopened),
      ).getByRole("textbox", {
        name: "Mock title",
      });
      await user.click(titleField);

      expect(titleField).toHaveFocus();

      await user.keyboard("{Escape}");

      expect(titleField).not.toHaveFocus();
    },
  editorSupport = {
    assertFocusedTitleConsumesEscape,
    assertPreviewConsumesEscapeBeforeClosing,
    closeDirtyEditorAndDiscard,
    openDirtyCloseDialogAndKeepEditing,
    openSlideshowEditor,
    reopenAndAssertMenuConsumesEscape,
    reopenEditorAndPressEscape,
  };

export default editorSupport;
