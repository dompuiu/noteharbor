import type { Dispatch, SetStateAction } from "react";
import { act, renderHook } from "@testing-library/react";
import { expect, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import type TableViewTypes from "../../src/types/table-view";
import fixturesModule from "../support/fixtures";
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
    const { calls } = vi.mocked(pageTable).mock,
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
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
  },
  shortcutsHarness = {
    MISSING_NOTE_ID,
    armFirstPageSelection,
    assertHomeRowFocused,
    key,
    makeOptions,
    pressKeys,
    setupShortcuts,
    setupTest,
  };

export default shortcutsHarness;
