import { describe, expect, test } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useNoteEditorControllerSupport from "./use-note-editor-controller.support";

const {
    expectAppendedNotes,
    expectFilterSelectionApplied,
    makeCollection,
    makeNote,
    route,
    saveEditedNote,
    setup,
    setupTest,
  } = useNoteEditorControllerSupport,
  otherCollection = makeCollection({ id: 2, name: "Other" }),
  updatedNote = makeNote({ collection_id: 2, id: 1 }),
  reorderedNote = makeNote({ collection_id: 1, id: 2 }),
  movedCollectionArguments = {
    collection: otherCollection,
    note: updatedNote,
    reordered: undefined,
  },
  reorderedListArguments = {
    collection: undefined,
    note: reorderedNote,
    reordered: [reorderedNote],
  },
  appendedRowArguments = {
    collection: undefined,
    note: reorderedNote,
    reordered: undefined,
  },
  exerciseSaves = function exerciseSaves(): void {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }));

    saveEditedNote({ ...movedCollectionArguments, result });

    expectFilterSelectionApplied(options);

    expect(options.showToast).toHaveBeenCalledWith("Moved to Other.");

    saveEditedNote({ ...reorderedListArguments, result });

    expect(options.setNotes).toHaveBeenLastCalledWith([reorderedNote]);

    saveEditedNote({ ...appendedRowArguments, result });

    expectAppendedNotes(options, reorderedNote);
  },
  registerConfirmOpenEscapeTest =
    function registerConfirmOpenEscapeTest(): void {
      test("escape is ignored while a confirmation is open", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          const { result, options } = setup(
            route({ kind: "edit", noteId: 1 }),
            { confirmOpenRef: { current: true } },
          );

          expect(result.current.editorOverlayOpen).toBe(true);

          act(() => {
            dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
          });

          expect(options.requestConfirmation).not.toHaveBeenCalled();
        });
      });
    },
  registerSaveSequenceTest = function registerSaveSequenceTest(): void {
    test("saves with a moved collection, a reordered list, and appended rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseSaves);
    });
  },
  registerShortcutGuardTest = function registerShortcutGuardTest(): void {
    test("editor shortcut actions need an editing note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, options } = setup(route());

        await act(async () => {
          await result.current.handleDeleteEditingNote();
          result.current.handleAddBeforeEditingNote();
        });

        expect(options.handleDeleteNote).not.toHaveBeenCalled();
        expect(options.navigateToTableRoute).not.toHaveBeenCalled();
      });
    });
  },
  registerSlideshowCreateTest = function registerSlideshowCreateTest(): void {
    test("add before opens create over the slideshow when editing over it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
          slideshowRouteActive: true,
        });

        act(() => {
          result.current.handleAddBeforeEditingNote();
        });

        expect(options.navigateToTableRoute).toHaveBeenCalledWith(
          expect.objectContaining({ kind: "slideshow", overlayCreate: true }),
        );
      });
    });
  };

describe("useNoteEditorController effects and saves", () => {
  registerConfirmOpenEscapeTest();
  registerSaveSequenceTest();
  registerShortcutGuardTest();
  registerSlideshowCreateTest();
});
