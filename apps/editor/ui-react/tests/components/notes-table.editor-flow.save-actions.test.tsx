import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import notesTableEditorFlowActionsSupport from "./notes-table.editor-flow.actions.support";
import notesTableEditorFlowSlideshowSupport from "./notes-table.editor-flow.slideshow.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    currentHash,
    openChangedEditor,
    openEditorOn,
    railAddButton,
    renderTable,
    rowFor,
    setupTest,
  } = notesTableEditorFlowSupport,
  { createNoteFromRail } = notesTableEditorFlowActionsSupport,
  { renderAndOpenSlideshowEditor } = notesTableEditorFlowSlideshowSupport,
  { updateNote } = apiModule,
  runAddStaysTest = async function runAddStaysTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    await user.click(railAddButton());
    await user.type(await screen.findByLabelText("Denomination"), "NEW");
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(currentHash()).toContain("edit/99");
    });

    await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
      "NEW",
    );
  },
  runAddCloseTest = async function runAddCloseTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await createNoteFromRail(user, "Add & close");

    {
      const createdRow = await rowFor("NEW");
      await waitFor(() => {
        expect(createdRow).toHaveFocus();
      });
    }

    expect(currentHash()).not.toContain("edit");
  },
  runSaveStaysTest = async function runSaveStaysTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openChangedEditor(user);
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(updateNote).toHaveBeenCalled();
    });

    expect(currentHash()).toContain("edit/1");
    await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
      "AAAA!",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
  runSaveNamesTest = async function runSaveNamesTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openEditorOn(user, "AAAA");

    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save & close" }),
    ).toBeInTheDocument();
  },
  runSaveOverSlideshowTest =
    async function runSaveOverSlideshowTest(): Promise<void> {
      const user = userEvent.setup(),
        field = await renderAndOpenSlideshowEditor(user);
      await user.type(field, "!");
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
        expect(currentHash()).toContain("overlay=edit");
      });

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "AAAA!",
      );
      expect(
        screen.queryByRole("dialog", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();
    },
  runSaveCloseOverSlideshowTest =
    async function runSaveCloseOverSlideshowTest(): Promise<void> {
      const user = userEvent.setup(),
        field = await renderAndOpenSlideshowEditor(user);
      await user.type(field, "!");
      await user.click(screen.getByRole("button", { name: "Save & close" }));

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
        expect(currentHash()).not.toContain("overlay");
      });

      expect(
        screen.queryByRole("dialog", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();
    },
  runCtrlSTest = async function runCtrlSTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openChangedEditor(user);
    await user.keyboard("{Control>}s{/Control}");

    await waitFor(() => {
      expect(updateNote).toHaveBeenCalled();
    });

    expect(currentHash()).toContain("edit/1");
    await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
      "AAAA!",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
  runCtrlShiftSTest = async function runCtrlShiftSTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    {
      const field = await openEditorOn(user, "AAAA");

      await user.type(field, "!");
    }
    await user.keyboard("{Control>}{Shift>}s{/Shift}{/Control}");

    await waitFor(() => {
      expect(currentHash()).not.toContain("edit");
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
  registerSaveActionTestsOne = function registerSaveActionTestsOne(): void {
    test("add stays in the editor on the new Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAddStaysTest);
    });

    test("add & close returns to the table on the new Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAddCloseTest);
    });

    test("save keeps the editor open on the edited Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveStaysTest);
    });
  },
  registerSaveActionTestsTwo = function registerSaveActionTestsTwo(): void {
    test("the two save actions have distinct accessible names", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveNamesTest);
    });

    test("save keeps the editor open over the slideshow on the edited Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveOverSlideshowTest);
    });

    test("save & close returns to the slideshow on the edited Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveCloseOverSlideshowTest);
    });
  },
  registerSaveActionTestsThree = function registerSaveActionTestsThree(): void {
    test("ctrl+S keeps the editor open on the edited Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCtrlSTest);
    });

    test("ctrl+shift+S closes the editor on the edited Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCtrlShiftSTest);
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

describe("two save actions", () => {
  registerSaveActionTestsOne();
  registerSaveActionTestsTwo();
  registerSaveActionTestsThree();
});
