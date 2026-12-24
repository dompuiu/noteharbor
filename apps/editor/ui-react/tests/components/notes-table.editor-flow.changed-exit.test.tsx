import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import notesTableEditorFlowExitSupport from "./notes-table.editor-flow.exit.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    currentHash,
    openBlurredChangedEditor,
    openEditorOn,
    railAddButton,
    renderTable,
    setupTest,
  } = notesTableEditorFlowSupport,
  {
    closeEditorWithCloseButton,
    closeEditorWithEscape,
    openEditorAndRestoreOriginal,
    registerChangedExitTests,
    requestCloseAndDismissWithEscape,
    respondToDialog,
  } = notesTableEditorFlowExitSupport,
  typePosition = async function typePosition(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
  ): Promise<void> {
    const input = screen.getByRole("textbox", {
      name: "Current note position",
    });
    await user.click(input);
    await user.type(input, value);
  },
  runUnchangedTypedJumpTest =
    async function runUnchangedTypedJumpTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await typePosition(user, "1{Enter}");

      await waitFor(() => {
        expect(currentHash()).toContain("edit/1");
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    },
  runUnchangedCloseTest =
    async function runUnchangedCloseTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "AAAA");
      await closeEditorWithCloseButton(user);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await openEditorOn(user, "AAAA");
      await closeEditorWithEscape(user);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    },
  runRestoreOriginalTest =
    async function runRestoreOriginalTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await openEditorAndRestoreOriginal(user);
      await user.click(screen.getByRole("button", { name: "Edit next note" }));

      await waitFor(() => {
        expect(currentHash()).toContain("edit/2");
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    },
  runSaveNeverPromptsTest =
    async function runSaveNeverPromptsTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      {
        const field = await openEditorOn(user, "AAAA");
        await user.type(field, "!");
      }

      await user.click(screen.getByRole("button", { name: "Save & close" }));

      await waitFor(() => {
        expect(currentHash()).not.toContain("edit");
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    },
  runKeyboardArrowTest = async function runKeyboardArrowTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openBlurredChangedEditor(user);
    await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await respondToDialog(user, undefined, "Keep editing");

    expect(currentHash()).toContain("edit/1");

    await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await respondToDialog(user, undefined, "Discard");
    await waitFor(() => {
      expect(currentHash()).toContain("edit/2");
    });
  },
  runChangedNewNoteTest =
    async function runChangedNewNoteTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.click(railAddButton());
      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Edit next note" }));

      {
        const dialog = await screen.findByRole("dialog");

        expect(
          within(dialog).getByRole("heading", { name: "Discard new note?" }),
        ).toBeInTheDocument();
      }
    },
  runCloseConfirmsTest = async function runCloseConfirmsTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openBlurredChangedEditor(user);
    await requestCloseAndDismissWithEscape(user);

    expect(currentHash()).toContain("edit/1");

    await user.click(screen.getByRole("button", { name: "Close" }));
    await respondToDialog(user, undefined, "Discard");

    await waitFor(() => {
      expect(currentHash()).not.toContain("edit");
    });
  },
  runEscapeChangedTest = async function runEscapeChangedTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openBlurredChangedEditor(user);
    await user.keyboard("{Escape}");

    expect(
      within(await screen.findByRole("dialog")).getByRole("heading", {
        name: "Discard changes?",
      }),
    ).toBeInTheDocument();
    expect(currentHash()).toContain("edit/1");
  },
  registerUnchangedExitTestsOne =
    function registerUnchangedExitTestsOne(): void {
      test("an unchanged typed jump navigates with no prompt", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runUnchangedTypedJumpTest);
      });

      test("an unchanged Note closes with no prompt from Close or Escape", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runUnchangedCloseTest);
      });
    },
  registerUnchangedExitTestsTwo =
    function registerUnchangedExitTestsTwo(): void {
      test("changing a value back to what it was does not arm the prompt", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runRestoreOriginalTest);
      });

      test("saving never prompts", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSaveNeverPromptsTest);
      });
    },
  registerChangedExitTestsOne = function registerChangedExitTestsOne(): void {
    test("a keyboard arrow is gated the same way", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runKeyboardArrowTest);
    });

    test("a changed new Note names what will be lost", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runChangedNewNoteTest);
    });
  },
  registerChangedExitTestsTwo = function registerChangedExitTestsTwo(): void {
    test("close confirms, and Escape dismisses the confirmation only", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCloseConfirmsTest);
    });

    test("escape on a changed Note asks before closing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEscapeChangedTest);
    });
  };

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

describe("leaving a changed Note editor", () => {
  registerChangedExitTests();

  describe("unchanged and saved exits do not prompt", () => {
    registerUnchangedExitTestsOne();
    registerUnchangedExitTestsTwo();
  });

  describe("changed exits ask before discarding", () => {
    registerChangedExitTestsOne();
    registerChangedExitTestsTwo();
  });
});
