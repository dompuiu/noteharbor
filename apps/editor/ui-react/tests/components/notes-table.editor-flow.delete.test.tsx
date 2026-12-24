import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import notesTableEditorFlowActionsSupport from "./notes-table.editor-flow.actions.support";
import notesTableEditorFlowExitSupport from "./notes-table.editor-flow.exit.support";
import notesTableEditorFlowSlideshowSupport from "./notes-table.editor-flow.slideshow.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { currentHash, note, notesState, renderTable, setupTest } =
    notesTableEditorFlowSupport,
  { openRowDeleteDialog } = notesTableEditorFlowActionsSupport,
  { respondToDialog } = notesTableEditorFlowExitSupport,
  { deleteEditingFromSlideshow } = notesTableEditorFlowSlideshowSupport,
  runSlideshowNextTest = async function runSlideshowNextTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    await deleteEditingFromSlideshow(user, "BBBB");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/3");
    });

    expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
  },
  runSlideshowPreviousTest =
    async function runSlideshowPreviousTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await deleteEditingFromSlideshow(user, "CCCC");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });
    },
  runSlideshowFirstTest =
    async function runSlideshowFirstTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await deleteEditingFromSlideshow(user, "AAAA");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });
    },
  runSlideshowOnlyTest = async function runSlideshowOnlyTest(): Promise<void> {
    notesState.notes = [note(1, "AAAA")];
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    await deleteEditingFromSlideshow(user, "AAAA");

    await waitFor(() => {
      expect(currentHash()).not.toContain("slideshow");
    });

    expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
  },
  runCancelDeleteTest = async function runCancelDeleteTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    await user.click(screen.getByRole("button", { name: "Actions for BBBB" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    {
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    }

    expect(screen.getByText("BBBB")).toBeInTheDocument();
  },
  runConfirmDeleteTest = async function runConfirmDeleteTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openRowDeleteDialog(user, "BBBB");
    await respondToDialog(user, "Delete BBBB?", "Delete");

    await waitFor(() => {
      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
    });
  },
  registerSlideshowDeleteTestsOne =
    function registerSlideshowDeleteTestsOne(): void {
      test("moves to the next note", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSlideshowNextTest);
      });

      test("moves to the previous note when it was the last", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSlideshowPreviousTest);
      });
    },
  registerSlideshowDeleteTestsTwo =
    function registerSlideshowDeleteTestsTwo(): void {
      test("moves to the next note when it was the first", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSlideshowFirstTest);
      });

      test("returns to the Table when it was the only note", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSlideshowOnlyTest);
      });
    },
  registerDialogDeleteTests = function registerDialogDeleteTests(): void {
    test("cancelling a delete keeps the Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCancelDeleteTest);
    });

    test("confirming a delete removes the Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runConfirmDeleteTest);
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

describe("deleting the Note being edited from the slideshow", () => {
  registerSlideshowDeleteTestsOne();
  registerSlideshowDeleteTestsTwo();
});

describe("destructive confirmations use the app dialog", () => {
  registerDialogDeleteTests();
});
