import type { Dispatch, SetStateAction } from "react";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import type TableViewTypes from "../../src/types/table-view";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableShortcuts from "../../src/lib/use-table-shortcuts";

interface ShortcutOptions {
  readonly activeNoteId: number | undefined;
  readonly announceReorderBlock: (message: string | undefined) => void;
  readonly bulkBarRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly canRenameCollection: boolean;
  readonly canReorder: boolean;
  readonly clearRowCursor: () => void;
  readonly clearSelection: () => void;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number | undefined;
  readonly cancelCollectionRename: () => void;
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly editorOverlayOpen: boolean;
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly focusFilterBar: () => void;
  readonly findHandleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
  readonly focusRowByNoteId: (
    noteId: number,
    options?: {
      readonly after?: () => void;
      readonly pinToTop?: boolean;
    },
  ) => void;
  readonly focusTableAnchor: () => void;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly handleCopyNoteDetails: (note: DomainTypes.Note) => void;
  readonly handleDeleteNote: (noteId: number) => Promise<boolean>;
  readonly handleKeyboardReorder: (direction: number) => void;
  readonly hasActiveFilters: boolean;
  readonly isCollectionEditing: boolean;
  readonly isNewCollection: boolean;
  readonly moveRowFocus: (
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  readonly noCollections: boolean;
  readonly onCancelCollectionEdit?: () => void;
  readonly openCreateNote: () => void;
  readonly openCreateNoteAfter: (referenceNoteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly openSlideshow: (noteId?: number) => void;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly pageTable: (
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  readonly panColumnsBy: (delta: number) => boolean;
  readonly panColumnsToEdge: (isToEnd: boolean) => boolean;
  readonly renamingCollection: boolean;
  readonly reorderHint: string | undefined;
  readonly reorderRail: boolean;
  readonly reorderSaveInFlightRef: LockedReferenceObject<boolean>;
  readonly rowActionsMenuMapRef: LockedReferenceObject<
    Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
  >;
  readonly rowElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly savingCollectionRename: boolean;
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
  readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
  readonly setConditions: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  readonly showShortcutsHelp: boolean;
  readonly slideshowRouteActive: boolean;
  readonly startCollectionRename: () => void;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableScreenRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableShellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const { makeCollection, makeNote } = fixturesModule,
  MISSING_NOTE_ID = 99,
  makeOptions = function makeOptions(
    overrides: Readonly<Partial<ShortcutOptions>> = {},
  ): ShortcutOptions {
    const note = makeNote({ id: 1 });
    return {
      activeNoteId: undefined,
      announceReorderBlock: vi.fn<(message: string | undefined) => void>(),
      bulkBarRef: { current: document.createElement("div") },
      canRenameCollection: false,
      canReorder: false,
      cancelCollectionRename: vi.fn<() => void>(),
      clearRowCursor: vi.fn<() => void>(),
      clearSelection: vi.fn<() => void>(),
      collection: makeCollection({ id: 1 }),
      collectionId: 1,
      confirmOpenRef: { current: false },
      editorOverlayOpen: false,
      escapeResumeNoteIdRef: { current: undefined },
      findHandleShortcut: vi.fn(() => false),
      focusFilterBar: vi.fn<() => void>(),
      focusRowByNoteId: vi.fn<
        (
          noteId: number,
          options?: {
            readonly after?: () => void;
            readonly pinToTop?: boolean;
          },
        ) => void
      >(),
      focusTableAnchor: vi.fn<() => void>(),
      focusedRowIdRef: { current: undefined as number | undefined },
      handleCopyNoteDetails: vi.fn<(note: DomainTypes.Note) => void>(),
      handleDeleteNote: vi.fn<(noteId: number) => Promise<boolean>>(
        async () => {
          await Promise.resolve();
          return true;
        },
      ),
      handleKeyboardReorder: vi.fn<(direction: number) => void>(),
      hasActiveFilters: false,
      isCollectionEditing: false,
      isNewCollection: false,
      moveRowFocus:
        vi.fn<
          (offset: number, onAfterFocus?: (noteId: number) => void) => void
        >(),
      noCollections: false,
      onCancelCollectionEdit: undefined,
      openCreateNote: vi.fn<() => void>(),
      openCreateNoteAfter: vi.fn<(referenceNoteId: number) => void>(),
      openEditor: vi.fn<(noteId: number) => void>(),
      openSlideshow: vi.fn<(noteId?: number) => void>(),
      orderedNotes: [note],
      pageTable:
        vi.fn<
          (direction: number, onAfterFocus?: (noteId: number) => void) => void
        >(),
      panColumnsBy: vi.fn(() => false),
      panColumnsToEdge: vi.fn(() => false),
      renamingCollection: false,
      reorderHint: undefined,
      reorderRail: false,
      reorderSaveInFlightRef: { current: false },
      rowActionsMenuMapRef: {
        current: new Map<number, TableViewTypes.ActionsMenuHandle>(),
      },
      rowElementMapRef: { current: new Map<number, LockedHTMLElement>() },
      savingCollectionRename: false,
      selectAllRef: { current: document.createElement("input") },
      selectedIdsRef: { current: [] as number[] },
      selectionTabArmedRef: { current: false },
      setConditions:
        vi.fn<
          Dispatch<SetStateAction<readonly DomainTypes.FilterCondition[]>>
        >(),
      setShowShortcutsHelp: vi.fn<(isOpen: boolean) => void>(),
      showShortcutsHelp: false,
      slideshowRouteActive: false,
      startCollectionRename: vi.fn<() => void>(),
      tableFocusAnchorRef: { current: document.createElement("div") },
      tableScreenRef: { current: document.createElement("div") },
      tableShellRef: { current: document.createElement("div") },
      ...overrides,
    };
  },
  key = function key(
    keyName: string,
    target: LockedEventTarget = document.body,
  ): KeyboardEvent {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: keyName,
    });
    target.dispatchEvent(event);
    return event;
  },
  setupShortcuts = function setupShortcuts(
    overrides: Readonly<Partial<ShortcutOptions>> = {},
  ): ShortcutOptions {
    const options = makeOptions(overrides);
    renderHook(() => {
      useTableShortcuts(options);
    });
    return options;
  },
  pressKeys = function pressKeys(...keyNames: readonly string[]): void {
    act(() => {
      for (const keyName of keyNames) {
        key(keyName);
      }
    });
  },
  armFirstPageSelection = function armFirstPageSelection(
    pageTable: (
      direction: number,
      onAfterFocus?: (noteId: number) => void,
    ) => void,
  ): void {
    const calls = vi.mocked(pageTable).mock.calls,
      arm = calls[0]?.[1];

    expect(arm).toBeTypeOf("function");

    arm?.(1);
  },
  assertHomeRowFocused = function assertHomeRowFocused(
    focusRowByNoteId: (
      noteId: number,
      options?: {
        readonly after?: () => void;
        readonly pinToTop?: boolean;
      },
    ) => void,
  ): void {
    const [noteId, focusOptions] =
      vi.mocked(focusRowByNoteId).mock.calls[0] ?? [];

    expect(noteId).toBe(1);
    expect(focusOptions?.after).toBeTypeOf("function");

    focusOptions?.after?.();
  },
  setupSelectionEscapeTargets = function setupSelectionEscapeTargets(): {
    input: HTMLInputElement;
    unrelated: HTMLDivElement;
  } {
    const input = document.createElement("input"),
      row = document.createElement("tr"),
      unrelated = document.createElement("div");
    row.setAttribute("class", "table-row-link");
    row.append(input);
    document.body.append(row, unrelated);
    return { input, unrelated };
  },
  assertSelectionEscapeIgnored = function assertSelectionEscapeIgnored(
    clearSelection: () => void,
    target: LockedEventTarget,
  ): void {
    act(() => {
      key("Escape", target);
    });

    expect(clearSelection).not.toHaveBeenCalled();
  },
  setupTableHeaderInput = function setupTableHeaderInput(): HTMLInputElement {
    const table = document.createElement("table"),
      thead = document.createElement("thead"),
      input = document.createElement("input");
    thead.append(input);
    table.append(thead);
    document.body.append(table);
    return input;
  },
  pressEscape = function pressEscape(target: LockedEventTarget): void {
    act(() => {
      key("Escape", target);
    });
  },
  createKeyboardRow = function createKeyboardRow(): HTMLTableRowElement {
    const row = document.createElement("tr");
    row.tabIndex = 0;
    row.setAttribute("class", "table-row-link");
    document.body.append(row);
    return row;
  },
  verifyRowDeleteAndCopyShortcuts = function verifyRowDeleteAndCopyShortcuts(
    {
      handleCopyNoteDetails,
      handleDeleteNote,
      openSlideshow,
    }: {
      readonly handleCopyNoteDetails: (note: DomainTypes.Note) => void;
      readonly handleDeleteNote: (noteId: number) => Promise<boolean>;
      readonly openSlideshow: (noteId?: number) => void;
    },
    row: LockedHTMLTableRowElement,
  ): void {
    row.focus();
    act(() => {
      key("o", row);
    });

    expect(openSlideshow).not.toHaveBeenCalled();

    act(() => {
      key("d", row);
      key("c", row);
    });

    expect(handleDeleteNote).toHaveBeenCalledWith(1);
    expect(handleCopyNoteDetails).toHaveBeenCalledWith(makeNote({ id: 1 }));
  },
  verifyMissingNoteShortcutIgnored = function verifyMissingNoteShortcutIgnored(
    row: LockedHTMLTableRowElement,
  ): void {
    const options = makeOptions({
        focusedRowIdRef: { current: MISSING_NOTE_ID },
        orderedNotes: [makeNote({ id: 2 })],
        rowElementMapRef: { current: new Map([[MISSING_NOTE_ID, row]]) },
      }),
      { unmount } = renderHook(() => {
        useTableShortcuts(options);
      });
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

    await runWithSetupModule(setupTest, () => {
      const options = setupShortcuts({
        selectedIdsRef: { current: [1] },
      });

      pressKeys("PageDown", "PageUp");

      expect(vi.mocked(options.pageTable).mock.calls).toStrictEqual([
        [1, expect.any(Function)],
        [-1, expect.any(Function)],
      ]);

      armFirstPageSelection(options.pageTable);

      expect(options.selectionTabArmedRef.current).toBe(true);

      pressKeys("Home", "End");

      assertHomeRowFocused(options.focusRowByNoteId);
    });
  });

  test("selection Escape ignores editable fields and unrelated elements", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { input, unrelated } = setupSelectionEscapeTargets(),
        options = setupShortcuts({
          selectedIdsRef: { current: [1] },
        });

      assertSelectionEscapeIgnored(options.clearSelection, input);
      assertSelectionEscapeIgnored(options.clearSelection, unrelated);
    });
  });

  test("header Escape falls back to the anchor without rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
      const options = makeOptions({
        renamingCollection: true,
        savingCollectionRename: false,
      });
      renderHook(() => {
        useTableShortcuts(options);
      });

      act(() => {
        key("Escape");
      });

      expect(options.cancelCollectionRename).toHaveBeenCalled();
    });
  });

  test("tab does nothing when the bulk bar has no focusable item", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
        renderHook(() => {
          useTableShortcuts(options);
        });

        act(() => {
          key("Tab", target);
        });

        expect(options.selectionTabArmedRef.current).toBe(true);
      }
    });
  });

  test("row shortcuts ignore missing menu handles and missing notes, and run delete and copy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const row = createKeyboardRow(),
        options = setupShortcuts({
          focusedRowIdRef: { current: 1 },
          rowElementMapRef: { current: new Map([[1, row]]) },
        });

      verifyRowDeleteAndCopyShortcuts(
        {
          handleCopyNoteDetails: options.handleCopyNoteDetails,
          handleDeleteNote: options.handleDeleteNote,
          openSlideshow: options.openSlideshow,
        },
        row,
      );
      verifyMissingNoteShortcutIgnored(row);
    });
  });
});
