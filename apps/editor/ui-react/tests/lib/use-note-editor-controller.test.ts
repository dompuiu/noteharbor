import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import tableRouteModule, { type TableRoute } from "../../src/lib/table-route";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useNoteEditorController from "../../src/lib/use-note-editor-controller";

var { makeCollection, makeNote } = fixturesModule,
  { emptyTableRoute } = tableRouteModule;

const OUT_OF_RANGE_EDITOR_POSITION = 99,
  route = function route(overrides: Partial<TableRoute> = {}): TableRoute {
    return { ...emptyTableRoute(), ...overrides };
  },
  setup = function setup(
    currentRoute: TableRoute,
    overrides: Record<string, unknown> = {},
  ) {
    const note = makeNote({ collection_id: 1, id: 1 }),
      notes = [note],
      options = {
        confirmOpenRef: { current: false },
        currentRoute,
        deferredRowFocusNoteIdRef: { current: undefined },
        editorCloseFocusRef: { current: undefined },
        editorOverlayRef: { current: document.createElement("section") },
        handleDeleteNote: vi.fn(async () => true),
        isNewCollection: false,
        lastRowFocusNoteIdRef: { current: undefined },
        navigateToTableRoute: vi.fn(),
        notes,
        orderedNotes: notes,
        requestConfirmation: vi.fn(async () => true),
        setActionError: vi.fn(),
        setNotes: vi.fn(),
        setSelectedIds: vi.fn(),
        showToast: vi.fn(),
        slideshowNotes: [],
        slideshowRoute: vi.fn(
          (noteId: number | undefined, overrides?: Partial<TableRoute>) => {
            const returnValue = {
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
      { result, unmount } = renderHook(() =>
        useNoteEditorController(options as never),
      );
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
    collection: ReturnType<typeof makeCollection> | undefined;
    note: DomainTypes.Note;
    reordered: DomainTypes.Note[] | undefined;
    result: EditorTestSetup["result"];
  }) {
    act(() => {
      result.current.handleSaveEditedNote({
        collection,
        intent: "return",
        note,
        reorderedNotes: reordered,
      });
    });
  },
  expectFilterSelectionApplied = function expectFilterSelectionApplied(
    options: EditorTestSetup["options"],
  ) {
    const filterSelection = options.setSelectedIds.mock.calls[0][0] as (
      ids: number[],
    ) => number[];

    expect(filterSelection([1, 2])).toStrictEqual([2]);
  },
  expectAppendedNotes = function expectAppendedNotes(
    options: EditorTestSetup["options"],
    reordered: DomainTypes.Note,
  ) {
    const appendNotes = options.setNotes.mock.calls.at(-1)?.[0] as (
      notes: DomainTypes.Note[],
    ) => DomainTypes.Note[];

    expect(appendNotes([makeNote({ id: 9 })])).toStrictEqual([
      makeNote({ id: 9 }),
      reordered,
    ]);
  };

type EditorTestSetup = ReturnType<typeof setup>;

describe("useNoteEditorController navigation", () => {
  test("blocks create actions in a new collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup(route(), {
          confirmOpenRef: { current: true },
        }),
        action = vi.fn();
      act(() => result.current.guardEditorExit(action));

      expect(action).not.toHaveBeenCalled();

      options.confirmOpenRef.current = false;
      act(() => result.current.guardEditorExit(action));

      expect(action).toHaveBeenCalledTimes(1);
    });
  });

  test("asks before discarding dirty edits and only runs on confirm", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup(route()),
        action = vi.fn();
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
      act(() => result.current.guardEditorExit(action));
      await act(async () => {
        await Promise.resolve();
      });

      expect(action).toHaveBeenCalled();
    });
  });

  test("moves between adjacent edits in the table and slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
        slideshowRouteActive: true,
      });

      act(() => result.current.navigateToAdjacentEdit());

      expect(options.navigateToTableRoute).not.toHaveBeenCalled();

      act(() => result.current.navigateToAdjacentEdit(2));

      expect(options.slideshowRoute).toHaveBeenCalled();
      expect(options.navigateToTableRoute).toHaveBeenCalledWith(
        expect.objectContaining({ noteId: 2, overlayEdit: true }),
        { replace: true },
      );
    });
  });

  test("jumps to a valid position and ignores out-of-range ones", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup(route({ kind: "edit", noteId: 1 }));

      act(() =>
        result.current.jumpEditorToPosition(OUT_OF_RANGE_EDITOR_POSITION),
      );

      expect(options.navigateToTableRoute).not.toHaveBeenCalled();

      act(() => result.current.jumpEditorToPosition(1));

      expect(options.navigateToTableRoute).toHaveBeenCalled();
    });
  });

  test("resolves a create slot whose reference left the filtered order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
        slideshowRouteActive: true,
      });

      act(() => result.current.handleAddBeforeEditingNote());

      expect(options.navigateToTableRoute).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "slideshow", overlayCreate: true }),
      );
    });
  });
});
