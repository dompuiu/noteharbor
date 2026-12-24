import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import notesTableEditorFlowSlideshowSupport from "./notes-table.editor-flow.slideshow.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    NEW_NOTE_ID,
    THIRD_NOTE_ID,
    currentHash,
    openSlideshowOn,
    renderTable,
    setupTest,
    slideshowAddButton,
  } = notesTableEditorFlowSupport,
  {
    dismissSlideshowCreateOverlay,
    expectCreateOverlayOverSlideshow,
    jumpImagePreviewToFourthPage,
    openSlideshowCreateForm,
    saveNewNoteFromSlideshow,
    startSlideshowCreateWithKeyboard,
  } = notesTableEditorFlowSlideshowSupport,
  { reorderNotes } = apiModule,
  typeSlideshowPosition = async function typeSlideshowPosition(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
  ): Promise<void> {
    const input = screen.getByRole("textbox", { name: "Note position" });
    await user.click(input);
    await user.type(input, value);
  },
  runAddOpensTest = async function runAddOpensTest(): Promise<void> {
    const user = userEvent.setup();
    await openSlideshowCreateForm(user);
    await expectCreateOverlayOverSlideshow();
  },
  runShortcutsInactiveTest =
    async function runShortcutsInactiveTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await startSlideshowCreateWithKeyboard(user);

      await user.keyboard("e");

      expect(currentHash()).toContain("overlay=create");
      expect(currentHash()).not.toContain("overlay=edit");
    },
  runAddCloseTest = async function runAddCloseTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openSlideshowOn(user, "BBBB");
    await saveNewNoteFromSlideshow(user, "Add & close");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/99");
    });

    expect(currentHash()).not.toContain("overlay");
    // The slideshow keeps the frozen list it was opened with: the context
    // (collection + filter/sort snapshot) survives the save-and-return.
    expect(currentHash()).toContain("collection=1");
    // The new Note landed immediately before BBBB (id 2).
    expect(reorderNotes).toHaveBeenCalledWith(
      [1, NEW_NOTE_ID, 2, THIRD_NOTE_ID],
      1,
    );
  },
  runSlideshowPositionTest =
    async function runSlideshowPositionTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "AAAA");
      await typeSlideshowPosition(user, "3{Enter}");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/3");
      });
    },
  runImagePreviewPositionTest =
    async function runImagePreviewPositionTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "AAAA");
      await jumpImagePreviewToFourthPage(user);

      // The 4th page in a front/back-per-note sequence is the second note's back.
      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2/preview/back");
      });
    },
  runAStartsETest = async function runAStartsETest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await openSlideshowOn(user, "BBBB");
    await dismissSlideshowCreateOverlay(user);

    await user.keyboard("e");
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/2");
      expect(currentHash()).toContain("overlay=edit");
    });
  },
  runAddStaysOverSlideshowTest =
    async function runAddStaysOverSlideshowTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "BBBB");

      await user.click(slideshowAddButton());
      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add" }));

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/99");
        expect(currentHash()).toContain("overlay=edit");
      });

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "NEW",
      );
    },
  registerSlideshowAddTestsOne = function registerSlideshowAddTestsOne(): void {
    test("add note opens create mode over the slideshow with the current count", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAddOpensTest);
    });

    test("the slideshow's shortcuts are inactive while the create overlay is open", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runShortcutsInactiveTest);
    });

    test("add & close returns to the slideshow on the new Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAddCloseTest);
    });
  },
  registerSlideshowAddTestsTwo = function registerSlideshowAddTestsTwo(): void {
    test("the slideshow's own counter jumps to a typed Note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSlideshowPositionTest);
    });

    test("the image preview's counter jumps to a typed page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runImagePreviewPositionTest);
    });
  },
  registerSlideshowAddTestsThree =
    function registerSlideshowAddTestsThree(): void {
      test("a starts adding and e opens the note on screen", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runAStartsETest);
      });

      test("add stays in the editor over the slideshow", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runAddStaysOverSlideshowTest);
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

describe("adding from the Note slideshow", () => {
  registerSlideshowAddTestsOne();
  registerSlideshowAddTestsTwo();
  registerSlideshowAddTestsThree();
});
