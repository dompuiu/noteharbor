import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "../../src/lib/table-route";
import type DomainTypes from "../../src/types/domain";
import type { RefObject } from "react";
import type { SaveSuccessResult } from "../../src/lib/note-form";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useNoteEditorController from "../../src/lib/use-note-editor-controller";

var { makeCollection, makeNote } = fixturesModule,
  { emptyTableRoute } = tableRouteModule;

const OUT_OF_RANGE_EDITOR_POSITION = 99,
  route = function route(
    overrides: Readonly<Partial<TableRoute>> = {},
  ): TableRoute {
    return { ...emptyTableRoute(), ...overrides };
  },
  setup = function setup(
    currentRoute: TableRoute,
    overrides: Readonly<Record<string, unknown>> = {},
  ): {
    note: DomainTypes.Note;
    options: {
      confirmOpenRef: { current: boolean };
      currentRoute: TableRoute;
      deferredRowFocusNoteIdRef: { current: undefined };
      editorCloseFocusRef: { current: undefined };
      editorOverlayRef: { current: HTMLElement };
      handleDeleteNote: Mock<() => Promise<boolean>>;
      isNewCollection: boolean;
      lastRowFocusNoteIdRef: { current: undefined };
      navigateToTableRoute: Mock;
      notes: DomainTypes.Note[];
      orderedNotes: DomainTypes.Note[];
      requestConfirmation: Mock<() => Promise<boolean>>;
      setActionError: Mock;
      setNotes: Mock;
      setSelectedIds: Mock;
      showToast: Mock;
      slideshowNotes: never[];
      slideshowRoute: Mock<
        (
          noteId: number | undefined,
          overrides?: Readonly<Partial<TableRoute>>,
        ) => TableRouteInput
      >;
      slideshowRouteActive: boolean;
    };
    result: {
      current: {
        closeEditor: () => void;
        closeEditorRef: RefObject<(() => void) | undefined>;
        createPositionMode: "before" | "end" | "after";
        createPositionReferenceId: number | undefined;
        creatingNote: boolean;
        currentEditingNotePosition: number | undefined;
        editingNoteId: number | undefined;
        editorOverlayOpen: boolean;
        guardEditorExit: (action: () => void) => void;
        handleAddBeforeEditingNote: () => void;
        handleDeleteEditingNote: () => Promise<void>;
        handleEditorDirtyChange: (isDirty: boolean) => void;
        handleEditorImagePreviewChange: (isOpen: boolean) => void;
        handleSaveEditedNote: (result: SaveSuccessResult) => void;
        jumpEditorToPosition: (position: number) => void;
        navigateToAdjacentEdit: (nextNoteId?: number) => void;
        nextEditingNoteId: number | undefined;
        openCreateNote: () => void;
        openCreateNoteAfter: (referenceNoteId: number) => void;
        openCreateNoteBefore: (referenceNoteId: number) => void;
        openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
        openEditor: (noteId: number) => void;
        previousEditingNoteId: number | undefined;
        resetEditorOverlayScroll: () => void;
        totalNotesInEditorList: number;
      };
    };
    unmount: () => void;
  } {
    const note = makeNote({ collection_id: 1, id: 1 }),
      notes = [note],
      options = {
        confirmOpenRef: { current: false },
        currentRoute,
        deferredRowFocusNoteIdRef: { current: undefined },
        editorCloseFocusRef: { current: undefined },
        editorOverlayRef: { current: document.createElement("section") },
        handleDeleteNote: vi.fn(async () => {
          await Promise.resolve();
          return true;
        }),
        isNewCollection: false,
        lastRowFocusNoteIdRef: { current: undefined },
        navigateToTableRoute: vi.fn(),
        notes,
        orderedNotes: notes,
        requestConfirmation: vi.fn(async () => {
          await Promise.resolve();
          return true;
        }),
        setActionError: vi.fn(),
        setNotes: vi.fn(),
        setSelectedIds: vi.fn(),
        showToast: vi.fn(),
        slideshowNotes: [],
        slideshowRoute: vi.fn(
          (
            noteId: number | undefined,
            overrides?: Readonly<Partial<TableRoute>>,
          ): TableRouteInput => {
            const returnValue: TableRouteInput = {
              kind: "slideshow",
              noteId,
              ...overrides,
            };
            return returnValue;
          },
        ),
        slideshowRouteActive: false,
        ...overrides,
      },
      { result, unmount } = renderHook(() => useNoteEditorController(options));
    return { note, options, result, unmount };
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
  },
  saveEditedNote = function saveEditedNote({
    collection,
    note,
    reordered,
    result,
  }: {
    readonly collection: DomainTypes.Collection | undefined;
    readonly note: DomainTypes.Note;
    readonly reordered: readonly DomainTypes.Note[] | undefined;
    readonly result: {
      readonly current: {
        readonly handleSaveEditedNote: (result: SaveSuccessResult) => void;
      };
    };
  }): void {
    act(() => {
      result.current.handleSaveEditedNote({
        collection,
        intent: "return",
        note,
        reorderedNotes: reordered,
      });
    });
  },
  expectFilterSelectionApplied =
    function expectFilterSelectionApplied(options: {
      readonly setSelectedIds: {
        readonly mock: {
          readonly calls: readonly (readonly unknown[])[];
        };
      };
    }): void {
      const filterSelection = options.setSelectedIds.mock.calls[0]?.[0];

      if (typeof filterSelection === "function") {
        expect(
          Reflect.apply(filterSelection, undefined, [[1, 2]]),
        ).toStrictEqual([2]);
      }
    },
  expectAppendedNotes = function expectAppendedNotes(
    options: {
      readonly setNotes: {
        readonly mock: {
          readonly calls: readonly (readonly unknown[])[];
        };
      };
    },
    reordered: DomainTypes.Note,
  ): void {
    const appendNotes = options.setNotes.mock.calls.at(-1)?.[0];

    if (typeof appendNotes === "function") {
      expect(
        Reflect.apply(appendNotes, undefined, [[makeNote({ id: 9 })]]),
      ).toStrictEqual([makeNote({ id: 9 }), reordered]);
    }
  };

describe("useNoteEditorController navigation", () => {
  test("blocks create actions in a new collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, options } = setup(route(), { isNewCollection: true });
      act(() => {
        result.current.openCreateNote();
        result.current.openCreateNoteBefore(1);
        result.current.openCreateNoteAfter(1);
        result.current.openCreateNoteOverSlideshow(1);
      });

      expect(options.navigateToTableRoute).not.toHaveBeenCalled();
    });
  });

  test("ignores exits when confirmation is open or nothing is dirty", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("asks before discarding dirty edits and only runs on confirm", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup(route()),
        action = vi.fn((): void => {});
      options.requestConfirmation.mockResolvedValueOnce(false);
      act(() => {
        result.current.handleEditorDirtyChange(true);
        result.current.guardEditorExit(action);
      });
      await act(async () => {
        await Promise.resolve();
      });

      expect(action).not.toHaveBeenCalled();

      options.requestConfirmation.mockResolvedValueOnce(true);
      act(() => {
        result.current.guardEditorExit(action);
      });
      await act(async () => {
        await Promise.resolve();
      });

      expect(action).toHaveBeenCalled();
    });
  });

  test("moves between adjacent edits in the table and slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("jumps to a valid position and ignores out-of-range ones", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, options } = setup(route({ kind: "edit", noteId: 1 }));

      act(() => {
        result.current.jumpEditorToPosition(OUT_OF_RANGE_EDITOR_POSITION);
      });

      expect(options.navigateToTableRoute).not.toHaveBeenCalled();

      act(() => {
        result.current.jumpEditorToPosition(1);
      });

      expect(options.navigateToTableRoute).toHaveBeenCalled();
    });
  });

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
});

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
