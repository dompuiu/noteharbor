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
} = useNoteEditorControllerSupport;

describe("useNoteEditorController effects and saves", () => {
  test("escape is ignored while a confirmation is open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
        confirmOpenRef: { current: true },
      });

      expect(result.current.editorOverlayOpen).toBe(true);

      act(() => {
        dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      });

      expect(options.requestConfirmation).not.toHaveBeenCalled();
    });
  });

  test("saves with a moved collection, a reordered list, and appended rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, options } = setup(route({ kind: "edit", noteId: 1 })),
        updated = makeNote({ collection_id: 2, id: 1 }),
        reordered = makeNote({ collection_id: 1, id: 2 });

      saveEditedNote({
        collection: makeCollection({ id: 2, name: "Other" }),
        note: updated,
        reordered: undefined,
        result,
      });
      expectFilterSelectionApplied(options);

      expect(options.showToast).toHaveBeenCalledWith("Moved to Other.");

      saveEditedNote({
        collection: undefined,
        note: reordered,
        reordered: [reordered],
        result,
      });

      expect(options.setNotes).toHaveBeenLastCalledWith([reordered]);

      saveEditedNote({
        collection: undefined,
        note: reordered,
        reordered: undefined,
        result,
      });
      expectAppendedNotes(options, reordered);
    });
  });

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
});
