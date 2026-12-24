import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useNoteEditorControllerSupport from "./use-note-editor-controller.support";

const { OUT_OF_RANGE_EDITOR_POSITION, route, setup, setupTest } =
    useNoteEditorControllerSupport,
  exerciseNewCollectionCreate = function exerciseNewCollectionCreate(): void {
    const { result, options } = setup(route(), { isNewCollection: true });
    act(() => {
      result.current.openCreateNote();
      result.current.openCreateNoteBefore(1);
      result.current.openCreateNoteAfter(1);
      result.current.openCreateNoteOverSlideshow(1);
    });

    expect(options.navigateToTableRoute).not.toHaveBeenCalled();
  },
  exerciseConfirmationOpenGuard =
    function exerciseConfirmationOpenGuard(): void {
      const { result, options } = setup(route(), {
          confirmOpenRef: { current: true },
        }),
        action = vi.fn((): void => {});
      act(() => {
        result.current.guardEditorExit(action);
      });

      expect(action).not.toHaveBeenCalled();

      options.confirmOpenRef.current = false;
      act(() => {
        result.current.guardEditorExit(action);
      });

      expect(action).toHaveBeenCalledTimes(1);
    },
  flushMicrotask = async function flushMicrotask(): Promise<void> {
    await act(async () => {
      await Promise.resolve();
    });
  },
  exerciseDirtyExitConfirm =
    async function exerciseDirtyExitConfirm(): Promise<void> {
      const { result, options } = setup(route()),
        action = vi.fn((): void => {});
      options.requestConfirmation.mockResolvedValueOnce(false);
      act(() => {
        result.current.handleEditorDirtyChange(true);
        result.current.guardEditorExit(action);
      });
      await flushMicrotask();

      expect(action).not.toHaveBeenCalled();

      options.requestConfirmation.mockResolvedValueOnce(true);
      act(() => {
        result.current.guardEditorExit(action);
      });
      await flushMicrotask();

      expect(action).toHaveBeenCalled();
    },
  exerciseAdjacentEdit = function exerciseAdjacentEdit(): void {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
      slideshowRouteActive: true,
    });
    act(() => {
      result.current.navigateToAdjacentEdit();
    });

    expect(options.navigateToTableRoute).not.toHaveBeenCalled();

    act(() => {
      result.current.navigateToAdjacentEdit(2);
    });

    expect(options.slideshowRoute).toHaveBeenCalled();
    expect(options.navigateToTableRoute).toHaveBeenCalledWith(
      expect.objectContaining({ noteId: 2, overlayEdit: true }),
      { replace: true },
    );
  },
  exercisePositionJump = function exercisePositionJump(): void {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }));

    act(() => {
      result.current.jumpEditorToPosition(OUT_OF_RANGE_EDITOR_POSITION);
    });

    expect(options.navigateToTableRoute).not.toHaveBeenCalled();

    act(() => {
      result.current.jumpEditorToPosition(1);
    });

    expect(options.navigateToTableRoute).toHaveBeenCalled();
  },
  registerNewCollectionTest = function registerNewCollectionTest(): void {
    test("blocks create actions in a new collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseNewCollectionCreate);
    });
  },
  registerConfirmationOpenTest = function registerConfirmationOpenTest(): void {
    test("ignores exits when confirmation is open or nothing is dirty", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseConfirmationOpenGuard);
    });
  },
  registerDirtyExitTest = function registerDirtyExitTest(): void {
    test("asks before discarding dirty edits and only runs on confirm", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseDirtyExitConfirm);
    });
  },
  registerAdjacentEditTest = function registerAdjacentEditTest(): void {
    test("moves between adjacent edits in the table and slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseAdjacentEdit);
    });
  },
  registerPositionJumpTest = function registerPositionJumpTest(): void {
    test("jumps to a valid position and ignores out-of-range ones", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exercisePositionJump);
    });
  },
  registerCreateSlotTest = function registerCreateSlotTest(): void {
    test("resolves a create slot whose reference left the filtered order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = setup(
          route({ afterId: 1, beforeId: undefined, kind: "create" }),
          { orderedNotes: [] },
        );

        expect(result.current.createPositionReferenceId).toBe(1);
        expect(result.current.createPositionMode).toBe("after");
      });
    });
  };

describe("useNoteEditorController navigation", () => {
  registerNewCollectionTest();
  registerConfirmationOpenTest();
  registerDirtyExitTest();
  registerAdjacentEditTest();
  registerPositionJumpTest();
  registerCreateSlotTest();
});
