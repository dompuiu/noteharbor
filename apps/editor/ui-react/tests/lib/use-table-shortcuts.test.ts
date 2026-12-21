import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableShortcuts from "../../src/lib/use-table-shortcuts";

let { makeCollection, makeNote } = fixturesModule;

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
  },
  setupShortcuts = function setupShortcuts(
    overrides: Record<string, unknown> = {},
  ) {
    const options = makeOptions(overrides);
    renderHook(() => useTableShortcuts(options as never));
    return options;
  },
  pressKeys = function pressKeys(...keyNames: string[]): void {
    act(() => {
      for (const keyName of keyNames) {
        key(keyName);
      }
    });
  },
  armFirstPageSelection = function armFirstPageSelection(
    options: ReturnType<typeof makeOptions>,
  ): void {
    const arm = options.pageTable.mock.calls[0][1] as (id: number) => void;
    arm(1);
  },
  assertHomeRowFocused = function assertHomeRowFocused(
    options: ReturnType<typeof makeOptions>,
  ): void {
    const [noteId, focusOptions] = options.focusRowByNoteId.mock.calls[0] ?? [];

    expect(noteId).toBe(1);
    expect(focusOptions?.after).toBeTypeOf("function");

    focusOptions?.after?.();
  },
  setupSelectionEscapeTargets = function setupSelectionEscapeTargets() {
    const input = document.createElement("input"),
      row = document.createElement("tr"),
      unrelated = document.createElement("div");
    row.className = "table-row-link";
    row.append(input);
    document.body.append(row, unrelated);
    return { input, unrelated };
  },
  assertSelectionEscapeIgnored = function assertSelectionEscapeIgnored(
    options: ReturnType<typeof makeOptions>,
    target: EventTarget,
  ): void {
    act(() => {
      key("Escape", target);
    });

    expect(options.clearSelection).not.toHaveBeenCalled();
  },
  setupTableHeaderInput = function setupTableHeaderInput() {
    const table = document.createElement("table"),
      thead = document.createElement("thead"),
      input = document.createElement("input");
    thead.append(input);
    table.append(thead);
    document.body.append(table);
    return input;
  },
  pressEscape = function pressEscape(target: EventTarget): void {
    act(() => {
      key("Escape", target);
    });
  },
  createKeyboardRow = function createKeyboardRow() {
    const row = document.createElement("tr");
    row.tabIndex = 0;
    row.className = "table-row-link";
    document.body.append(row);
    return row;
  },
  verifyRowDeleteAndCopyShortcuts = function verifyRowDeleteAndCopyShortcuts(
    options: ReturnType<typeof makeOptions>,
    row: HTMLTableRowElement,
  ): void {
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
  },
  verifyMissingNoteShortcutIgnored = function verifyMissingNoteShortcutIgnored(
    row: HTMLTableRowElement,
  ): void {
    const options = makeOptions({
        focusedRowIdRef: { current: MISSING_NOTE_ID },
        orderedNotes: [makeNote({ id: 2 })],
        rowElementMapRef: { current: new Map([[MISSING_NOTE_ID, row]]) },
      }),
      { unmount } = renderHook(() => useTableShortcuts(options as never));
    row.focus();
    act(() => {
      key("e", row);
    });

    expect(options.openEditor).not.toHaveBeenCalled();

    unmount();
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
  };

describe("useTableShortcuts row navigation and selection escapes", () => {
  test("pages and jumps to the first and last row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const options = setupShortcuts({
        selectedIdsRef: { current: [1] },
      });

      pressKeys("PageDown", "PageUp");

      expect(options.pageTable.mock.calls).toStrictEqual([
        [1, expect.any(Function)],
        [-1, expect.any(Function)],
      ]);

      armFirstPageSelection(options);

      expect(options.selectionTabArmedRef.current).toBe(true);

      pressKeys("Home", "End");

      assertHomeRowFocused(options);
    });
  });

  test("selection Escape ignores editable fields and unrelated elements", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { input, unrelated } = setupSelectionEscapeTargets(),
        options = setupShortcuts({
          selectedIdsRef: { current: [1] },
        });

      assertSelectionEscapeIgnored(options, input);
      assertSelectionEscapeIgnored(options, unrelated);
    });
  });

  test("header Escape falls back to the anchor without rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const input = setupTableHeaderInput(),
        options = setupShortcuts({ orderedNotes: [] });

      pressEscape(input);

      expect(options.focusTableAnchor).toHaveBeenCalled();
      expect(options.clearRowCursor).toHaveBeenCalled();
    });
  });
});

describe("useTableShortcuts collection and row shortcuts", () => {
  test("escape cancels an inline rename while not saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
  });

  test("tab does nothing when the bulk bar has no focusable item", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
  });

  test("row shortcuts ignore missing menu handles and missing notes, and run delete and copy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const row = createKeyboardRow(),
        options = setupShortcuts({
          focusedRowIdRef: { current: 1 },
          rowElementMapRef: { current: new Map([[1, row]]) },
        });

      verifyRowDeleteAndCopyShortcuts(options, row);
      verifyMissingNoteShortcutIgnored(row);
    });
  });
});
