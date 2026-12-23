import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import notesTableEditorFlowActionsSupport from "./notes-table.editor-flow.actions.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";

const {
    blurActiveElement,
    currentHash,
    openChangedEditor,
    openEditorOn,
    renderTable,
    setupTest,
  } = notesTableEditorFlowSupport,
  {
    editPositionField,
    openFrontImagePreviewInEditor,
    setFrontImageNotesDatabase,
  } = notesTableEditorFlowActionsSupport,
  respondToDialog = async function respondToDialog(
    user: UserEvent,
    headingName: string | undefined,
    buttonName: string,
  ): Promise<void> {
    const dialog = await screen.findByRole("dialog");

    if (headingName !== undefined && headingName.length > 0) {
      expect(
        within(dialog).getByRole("heading", { name: headingName }),
      ).toBeInTheDocument();
    }

    await user.click(within(dialog).getByRole("button", { name: buttonName }));
  },
  openEditorAndRestoreOriginal = async function openEditorAndRestoreOriginal(
    user: UserEvent,
  ): Promise<void> {
    const field = await openEditorOn(user, "AAAA");
    await user.type(field, "!");
    await user.clear(field);
    await user.type(field, "AAAA");
  },
  closeEditorWithCloseButton = async function closeEditorWithCloseButton(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  },
  closeEditorWithEscape = async function closeEditorWithEscape(
    user: UserEvent,
  ): Promise<void> {
    const field = await screen.findByLabelText("Denomination");
    act(() => {
      field.blur();
    });
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  },
  requestCloseAndDismissWithEscape =
    async function requestCloseAndDismissWithEscape(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("button", { name: "Close" }));
      await screen.findByRole("dialog");
      // Escape closes the confirmation without discarding anything.
      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    },
  attemptNextNoteNavigation = async function attemptNextNoteNavigation(
    user: UserEvent,
    headingName: string | undefined,
    buttonName: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Edit next note" }));
    await respondToDialog(user, headingName, buttonName);
  },
  registerChangedExitTests = function registerChangedExitTests(): void {
    test("navigating away from a changed Note asks first", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openChangedEditor(user);
        await attemptNextNoteNavigation(
          user,
          "Discard changes?",
          "Keep editing",
        );

        expect(currentHash()).toContain("edit/1");
        await expect(
          screen.findByLabelText("Denomination"),
        ).resolves.toHaveValue("AAAA!");

        // Discard completes the navigation.
        await attemptNextNoteNavigation(user, undefined, "Discard");

        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });
      });
    });

    test("an unchanged Note navigates with no prompt", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openEditorOn(user, "AAAA");

        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );

        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    test("escape closes the Image popover, not the editor behind it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        setFrontImageNotesDatabase();
        {
          const trigger = await openFrontImagePreviewInEditor(user);

          await user.keyboard("{Escape}");

          expect(
            screen.queryByRole("dialog", { name: "AAAA" }),
          ).not.toBeInTheDocument();
          // The draft stays open under the layer it opened, and focus returns to
          // The action that enlarged the scan.
          expect(currentHash()).toContain("edit/1");
          expect(screen.getByLabelText("Denomination")).toHaveValue("AAAA");
          expect(trigger).toHaveFocus();
        }
      });
    });

    test("escape belongs to the popover even when focus has left it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        setFrontImageNotesDatabase();
        await openFrontImagePreviewInEditor(user);

        // Nothing behind the popover may close the draft when the layer, not its
        // Inner focus, is what still owns the key.
        act(() => {
          blurActiveElement();
        });
        await user.keyboard("{Escape}");

        expect(
          screen.queryByRole("dialog", { name: "AAAA" }),
        ).not.toBeInTheDocument();
        expect(currentHash()).toContain("edit/1");
        expect(screen.getByLabelText("Denomination")).toHaveValue("AAAA");
      });
    });

    test("stepping through unchanged notes never prompts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openEditorOn(user, "AAAA");

        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );
        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });

        // Step again while the next Note is still loading: no false dirty flag.
        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );
        await waitFor(() => {
          expect(currentHash()).toContain("edit/3");
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    test("a typed jump is gated the same way", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openChangedEditor(user);
        await editPositionField(user, "2{Enter}");
        await respondToDialog(user, undefined, "Discard");

        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });
      });
    });
  },
  notesTableEditorFlowExitSupport = {
    attemptNextNoteNavigation,
    closeEditorWithCloseButton,
    closeEditorWithEscape,
    openEditorAndRestoreOriginal,
    registerChangedExitTests,
    requestCloseAndDismissWithEscape,
    respondToDialog,
  };

export default notesTableEditorFlowExitSupport;
