import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { makeCollection, makeNote } from "../test/fixtures";
import { useNoteEditorController } from "./useNoteEditorController";
import { emptyTableRoute } from "./tableRoute";
import type { TableRoute } from "./tableRoute";
import type { Note } from "../types/domain";

function route(overrides: Partial<TableRoute> = {}): TableRoute {
  return { ...emptyTableRoute(), ...overrides };
}

afterEach(() => {
  document.body.innerHTML = "";
});

function setup(
  currentRoute: TableRoute,
  overrides: Record<string, unknown> = {},
) {
  const note = makeNote({ id: 1, collection_id: 1 });
  const notes = [note];
  const options = {
    confirmOpenRef: { current: false },
    currentRoute,
    currentRouteRef: { current: currentRoute },
    deferredRowFocusNoteIdRef: { current: null },
    editorCloseFocusRef: { current: null },
    editorOverlayRef: { current: document.createElement("section") },
    handleDeleteNote: vi.fn(async () => true),
    isNewCollection: false,
    lastRowFocusNoteIdRef: { current: null },
    navigateToTableRoute: vi.fn(),
    notes,
    orderedNotes: notes,
    requestConfirmation: vi.fn(async () => true),
    setActionError: vi.fn(),
    setNotes: vi.fn(),
    setSelectedIds: vi.fn(),
    setSlideshowNotes: vi.fn(),
    showToast: vi.fn(),
    slideshowNotes: [],
    slideshowRoute: vi.fn(
      (noteId: number | null, overrides?: Partial<TableRoute>) => ({
        kind: "slideshow",
        noteId,
        ...overrides,
      }),
    ),
    slideshowRouteActive: false,
    ...overrides,
  };
  const { result, unmount } = renderHook(() =>
    useNoteEditorController(options as never),
  );
  return { result, options, unmount, note };
}

describe("useNoteEditorController navigation", () => {
  test("blocks create actions in a new collection", () => {
    const { result, options } = setup(route(), { isNewCollection: true });
    act(() => {
      result.current.openCreateNote();
      result.current.openCreateNoteBefore(1);
      result.current.openCreateNoteAfter(1);
      result.current.openCreateNoteOverSlideshow(1);
    });
    expect(options.navigateToTableRoute).not.toHaveBeenCalled();
  });

  test("ignores exits when confirmation is open or nothing is dirty", () => {
    const { result, options } = setup(route(), {
      confirmOpenRef: { current: true },
    });
    const action = vi.fn();
    act(() => result.current.guardEditorExit(action));
    expect(action).not.toHaveBeenCalled();

    options.confirmOpenRef.current = false;
    act(() => result.current.guardEditorExit(action));
    expect(action).toHaveBeenCalledTimes(1);
  });

  test("asks before discarding dirty edits and only runs on confirm", async () => {
    const { result, options } = setup(route());
    const action = vi.fn();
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

  test("moves between adjacent edits in the table and slideshow", () => {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
      slideshowRouteActive: true,
    });

    act(() => result.current.navigateToAdjacentEdit(null));
    expect(options.navigateToTableRoute).not.toHaveBeenCalled();

    act(() => result.current.navigateToAdjacentEdit(2));
    expect(options.slideshowRoute).toHaveBeenCalled();
    expect(options.navigateToTableRoute).toHaveBeenCalledWith(
      expect.objectContaining({ noteId: 2, overlayEdit: true }),
      { replace: true },
    );
  });

  test("jumps to a valid position and ignores out-of-range ones", () => {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }));

    act(() => result.current.jumpEditorToPosition(99));
    expect(options.navigateToTableRoute).not.toHaveBeenCalled();

    act(() => result.current.jumpEditorToPosition(1));
    expect(options.navigateToTableRoute).toHaveBeenCalled();
  });

  test("resolves a create slot whose reference left the filtered order", () => {
    const { result } = setup(
      route({ kind: "create", afterId: 1, beforeId: null }),
      { orderedNotes: [] },
    );

    expect(result.current.createPositionReferenceId).toBe(1);
    expect(result.current.createPositionMode).toBe("after");
  });
});

describe("useNoteEditorController effects and saves", () => {
  test("Escape is ignored while a confirmation is open", () => {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
      confirmOpenRef: { current: true },
    });
    expect(result.current.editorOverlayOpen).toBe(true);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(options.requestConfirmation).not.toHaveBeenCalled();
  });

  test("saves with a moved collection, a reordered list, and appended rows", () => {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }));
    const updated = makeNote({ id: 1, collection_id: 2 });
    const reordered = makeNote({ id: 2, collection_id: 1 });

    act(() => {
      result.current.handleSaveEditedNote(
        updated,
        null,
        makeCollection({ id: 2, name: "Other" }),
      );
    });
    const filterSelection = options.setSelectedIds.mock.calls[0][0] as (
      ids: number[],
    ) => number[];
    expect(filterSelection([1, 2])).toEqual([2]);
    expect(options.showToast).toHaveBeenCalledWith("Moved to Other.");

    act(() => {
      result.current.handleSaveEditedNote(reordered, [reordered], null);
    });
    const updateSlideshow = options.setSlideshowNotes.mock.calls.at(
      -1,
    )?.[0] as (notes: Note[]) => Note[];
    expect(updateSlideshow([])).toEqual([]);

    act(() => {
      result.current.handleSaveEditedNote(reordered, null, null);
    });
    const appendNotes = options.setNotes.mock.calls.at(-1)?.[0] as (
      notes: Note[],
    ) => Note[];
    expect(appendNotes([makeNote({ id: 9 })])).toEqual([
      makeNote({ id: 9 }),
      reordered,
    ]);
    const updateExistingSlideshow = options.setSlideshowNotes.mock.calls.at(
      -1,
    )?.[0] as (notes: Note[]) => Note[];
    expect(updateExistingSlideshow([makeNote({ id: 9 })])).toEqual([
      makeNote({ id: 9 }),
    ]);
  });

  test("editor shortcut actions need an editing note", async () => {
    const { result, options } = setup(route());

    await act(async () => {
      await result.current.handleDeleteEditingNote();
      result.current.handleAddBeforeEditingNote();
    });
    expect(options.handleDeleteNote).not.toHaveBeenCalled();
    expect(options.navigateToTableRoute).not.toHaveBeenCalled();
  });

  test("Add before opens create over the slideshow when editing over it", () => {
    const { result, options } = setup(route({ kind: "edit", noteId: 1 }), {
      slideshowRouteActive: true,
    });

    act(() => result.current.handleAddBeforeEditingNote());
    expect(options.navigateToTableRoute).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "slideshow", overlayCreate: true }),
    );
  });
});
