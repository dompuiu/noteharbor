import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import editorSupportModule from "./app.all-notes.editor-support";
import fixturesModule from "./app.all-notes.fixtures";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteCategory: vi.fn(),
      getAllNotes: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getShowcases: vi.fn(),
    },
  };
  return returnValue;
});

// The All notes table is virtualized now, so the app test needs the same
// Windowing stand-in the Table screen's tests use; the real virtualizer sees
// No layout in `jsdom` and would render no rows.
vi.mock("../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("./support/windowed-virtualizer");

  return { default: makeWindowedVirtualizer({ rowHeight: 45 }) };
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.all-notes.component-mocks");
  return componentMocks.noteEditForm;
});

const { getAllNotes, setupTest } = fixturesModule,
  {
    assertFocusedTitleConsumesEscape,
    assertPreviewConsumesEscapeBeforeClosing,
    closeDirtyEditorAndDiscard,
    openDirtyCloseDialogAndKeepEditing,
    openSlideshowEditor,
    reopenAndAssertMenuConsumesEscape,
    reopenEditorAndPressEscape,
  } = editorSupportModule,
  runPristineCloseTest = async function runPristineCloseTest(): Promise<void> {
    const user = userEvent.setup(),
      editor = await openSlideshowEditor(user);

    await user.click(within(editor).getByRole("button", { name: "Close" }));

    expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();

    await reopenEditorAndPressEscape(user);

    expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Discard changes?" }),
    ).not.toBeInTheDocument();
  },
  runDirtyCloseTest = async function runDirtyCloseTest(): Promise<void> {
    const user = userEvent.setup(),
      editor = await openSlideshowEditor(user);

    await openDirtyCloseDialogAndKeepEditing(user, editor);

    expect(
      screen.queryByRole("heading", { name: "Discard changes?" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Note editor screen")).toBeInTheDocument();

    await closeDirtyEditorAndDiscard(user);
    await waitFor(() => {
      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    });
  },
  runEscapeDirtyTest = async function runEscapeDirtyTest(): Promise<void> {
    const user = userEvent.setup(),
      editor = await openSlideshowEditor(user);

    await user.click(
      within(editor).getByRole("button", { name: "Mark dirty" }),
    );
    await user.keyboard("{Escape}");

    await expect(
      screen.findByRole("heading", { name: "Discard changes?" }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText("Note editor screen")).toBeInTheDocument();
  },
  runEscapeConsumersTest =
    async function runEscapeConsumersTest(): Promise<void> {
      const user = userEvent.setup(),
        editor = await openSlideshowEditor(user);

      await assertPreviewConsumesEscapeBeforeClosing(user, editor);
      {
        const reopened = await reopenAndAssertMenuConsumesEscape(user);
        await assertFocusedTitleConsumesEscape(user, reopened);
      }

      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
    },
  runKeyboardOffTest = async function runKeyboardOffTest(): Promise<void> {
    const user = userEvent.setup();
    await openSlideshowEditor(user);

    await user.keyboard("{ArrowRight}e");

    expect(screen.getByText("Note editor screen")).toHaveAttribute(
      "data-note-id",
      "1",
    );
    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1",
    );
  },
  runSaveReturnTest = async function runSaveReturnTest(): Promise<void> {
    const user = userEvent.setup(),
      editor = await openSlideshowEditor(user);

    await user.click(
      within(editor).getByRole("button", { name: "Save and return" }),
    );

    await waitFor(() => {
      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    });

    await expect(screen.findByText("Note saved")).resolves.toBeInTheDocument();
    expect(getAllNotes).toHaveBeenCalledTimes(2);
  },
  runSaveStayTest = async function runSaveStayTest(): Promise<void> {
    const user = userEvent.setup(),
      editor = await openSlideshowEditor(user);

    await user.click(
      within(editor).getByRole("button", { name: "Save and stay" }),
    );

    await waitFor(() => {
      expect(getAllNotes).toHaveBeenCalledTimes(2);
    });

    expect(screen.getByText("Note editor screen")).toBeInTheDocument();
    expect(screen.queryByText("Note saved")).not.toBeInTheDocument();
  },
  registerSlideshowEditorTestsOne =
    function registerSlideshowEditorTestsOne(): void {
      test("closing a pristine editor closes immediately, by button or Escape", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runPristineCloseTest);
      });

      test("closing a dirty editor asks before discarding, and Keep editing keeps it open", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runDirtyCloseTest);
      });

      test("escape guards a dirty editor before closing", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runEscapeDirtyTest);
      });
    },
  registerSlideshowEditorTestsTwo =
    function registerSlideshowEditorTestsTwo(): void {
      test("the image preview, menus, and focused fields consume Escape first", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runEscapeConsumersTest);
      });

      test("the slideshow keyboard handler stays off while the editor is open", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runKeyboardOffTest);
      });
    },
  registerSlideshowEditorTestsThree =
    function registerSlideshowEditorTestsThree(): void {
      test("saving with return closes the editor, reloads, and shows the saved toast", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSaveReturnTest);
      });

      test("saving with stay keeps the editor open, reloads, and skips the toast", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSaveStayTest);
      });
    };

describe("all notes slideshow editor", () => {
  registerSlideshowEditorTestsOne();
  registerSlideshowEditorTestsTwo();
  registerSlideshowEditorTestsThree();
});
