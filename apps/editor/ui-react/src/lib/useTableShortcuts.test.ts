import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { makeCollection, makeNote } from "../test/fixtures";
import { useTableShortcuts } from "./useTableShortcuts";

afterEach(() => {
  document.body.innerHTML = "";
});

const MISSING_NOTE_ID = 99,
  makeOptions = function makeOptions(overrides: Record<string, unknown> = {}) {
    const note = makeNote({ id: 1 });
    return {
      activeNoteId: undefined,
      announceReorderBlock: vi.fn(),
      bulkBarRef: { current: undefined },
      canRenameCollection: false,
      canReorder: false,
      cancelCollectionRename: vi.fn(),
      clearRowCursor: vi.fn(),
      clearSelection: vi.fn(),
      collection: makeCollection({ id: 1 }),
      collectionId: 1,
      confirmOpenRef: { current: false },
      editorOverlayOpen: false,
      escapeResumeNoteIdRef: { current: undefined },
      findHandleShortcut: vi.fn(() => false),
      focusFilterBar: vi.fn(),
      focusRowByNoteId:
        vi.fn<
          (
            noteId: number,
            options?: { after?: () => void; pinToTop?: boolean },
          ) => void
        >(),
      focusTableAnchor: vi.fn(),
      focusedRowIdRef: { current: undefined as number | undefined },
      handleCopyNoteDetails: vi.fn(),
      handleDeleteNote: vi.fn(async () => true),
      handleKeyboardReorder: vi.fn(),
      hasActiveFilters: false,
      isCollectionEditing: false,
      isNewCollection: false,
      moveRowFocus: vi.fn(),
      noCollections: false,
      onCancelCollectionEdit: undefined,
      openCreateNote: vi.fn(),
      openCreateNoteAfter: vi.fn(),
      openEditor: vi.fn(),
      openSlideshow: vi.fn(),
      orderedNotes: [note],
      pageTable: vi.fn(),
      panColumnsBy: vi.fn(() => false),
      panColumnsToEdge: vi.fn(() => false),
      renamingCollection: false,
      reorderHint: undefined,
      reorderRail: false,
      reorderSaveInFlightRef: { current: false },
      reorderTrigger: { scrollToOffset: vi.fn() },
      rowActionsMenuMapRef: { current: new Map() },
      rowElementMapRef: { current: new Map() },
      savingCollectionRename: false,
      selectAllRef: { current: undefined },
      selectedIdsRef: { current: [] as number[] },
      selectionTabArmedRef: { current: false },
      setConditions: vi.fn(),
      setShowShortcutsHelp: vi.fn(),
      showShortcutsHelp: false,
      slideshowRouteActive: false,
      startCollectionRename: vi.fn(),
      tableFocusAnchorRef: { current: undefined },
      tableScreenRef: { current: undefined },
      tableShellRef: { current: undefined },
      ...overrides,
    };
  },
  key = function key(
    keyName: string,
    target: EventTarget = document.body,
    init: KeyboardEventInit = {},
  ) {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: keyName,
      ...init,
    });
    target.dispatchEvent(event);
    return event;
  };

describe("useTableShortcuts row navigation and selection escapes", () => {
  test("pages and jumps to the first and last row", () => {
    expect.hasAssertions();

    const options = makeOptions({
      selectedIdsRef: { current: [1] },
    });
    renderHook(() => useTableShortcuts(options as never));

    act(() => {
      key("PageDown");
      key("PageUp");
    });

    expect(options.pageTable.mock.calls).toEqual([
      [1, expect.any(Function)],
      [-1, expect.any(Function)],
    ]);

    {
      const arm = options.pageTable.mock.calls[0][1] as (id: number) => void;
      arm(1);
    }

    expect(options.selectionTabArmedRef.current).toBe(true);

    act(() => {
      key("Home");
      key("End");
    });
    {
      const [noteId, focusOptions] =
        options.focusRowByNoteId.mock.calls[0] ?? [];

      expect(noteId).toBe(1);
      expect(focusOptions?.after).toBeTypeOf("function");

      focusOptions?.after?.();
    }
  });

  test("selection Escape ignores editable fields and unrelated elements", () => {
    expect.hasAssertions();

    const input = document.createElement("input"),
      row = document.createElement("tr");
    row.className = "table-row-link";
    row.append(input);
    {
      const unrelated = document.createElement("div");
      document.body.append(row, unrelated);
      {
        const options = makeOptions({
          selectedIdsRef: { current: [1] },
        });
        renderHook(() => useTableShortcuts(options as never));

        act(() => {
          key("Escape", input);
        });

        expect(options.clearSelection).not.toHaveBeenCalled();

        act(() => {
          key("Escape", unrelated);
        });

        expect(options.clearSelection).not.toHaveBeenCalled();
      }
    }
  });

  test("header Escape falls back to the anchor without rows", () => {
    expect.hasAssertions();

    const table = document.createElement("table"),
      thead = document.createElement("thead"),
      input = document.createElement("input");
    thead.append(input);
    table.append(thead);
    document.body.append(table);
    {
      const options = makeOptions({ orderedNotes: [] });
      renderHook(() => useTableShortcuts(options as never));

      act(() => {
        key("Escape", input);
      });

      expect(options.focusTableAnchor).toHaveBeenCalled();
      expect(options.clearRowCursor).toHaveBeenCalled();
    }
  });
});

describe("useTableShortcuts collection and row shortcuts", () => {
  test("Escape cancels an inline rename while not saving", () => {
    expect.hasAssertions();

    const options = makeOptions({
      renamingCollection: true,
      savingCollectionRename: false,
    });
    renderHook(() => useTableShortcuts(options as never));

    act(() => {
      key("Escape");
    });

    expect(options.cancelCollectionRename).toHaveBeenCalled();
  });

  test("Tab does nothing when the bulk bar has no focusable item", () => {
    expect.hasAssertions();

    const shell = document.createElement("div"),
      target = document.createElement("button");
    shell.append(target);
    document.body.append(shell);
    {
      const options = makeOptions({
        bulkBarRef: { current: document.createElement("div") },
        selectedIdsRef: { current: [1] },
        selectionTabArmedRef: { current: true },
        tableShellRef: { current: shell },
      });
      renderHook(() => useTableShortcuts(options as never));

      act(() => {
        key("Tab", target);
      });

      expect(options.selectionTabArmedRef.current).toBe(true);
    }
  });

  test("row shortcuts ignore missing menu handles and missing notes, and run delete and copy", () => {
    expect.hasAssertions();

    const row = document.createElement("tr");
    row.tabIndex = 0;
    row.className = "table-row-link";
    document.body.append(row);
    {
      const options = makeOptions({
        focusedRowIdRef: { current: 1 },
        rowElementMapRef: { current: new Map([[1, row]]) },
      });
      renderHook(() => useTableShortcuts(options as never));
      row.focus();

      act(() => {
        key("o", row);
      });

      expect(options.openSlideshow).not.toHaveBeenCalled();

      act(() => {
        key("d", row);
        key("c", row);
      });

      expect(options.handleDeleteNote).toHaveBeenCalledWith(1);
      expect(options.handleCopyNoteDetails).toHaveBeenCalledWith(
        makeNote({ id: 1 }),
      );
    }

    {
      const missing = makeOptions({
          focusedRowIdRef: { current: MISSING_NOTE_ID },
          orderedNotes: [makeNote({ id: 2 })],
          rowElementMapRef: { current: new Map([[MISSING_NOTE_ID, row]]) },
        }),
        second = renderHook(() => useTableShortcuts(missing as never));
      row.focus();
      act(() => {
        key("e", row);
      });

      expect(missing.openEditor).not.toHaveBeenCalled();

      second.unmount();
    }
  });
});
