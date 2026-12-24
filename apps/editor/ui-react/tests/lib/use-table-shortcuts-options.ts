import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../../src/types/domain";
import type TableViewTypes from "../../src/types/table-view";
import fixturesModule from "../support/fixtures";
import { vi } from "vitest";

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

type ShortcutReferenceOptions = Pick<
  ShortcutOptions,
  | "bulkBarRef"
  | "confirmOpenRef"
  | "escapeResumeNoteIdRef"
  | "focusedRowIdRef"
  | "reorderSaveInFlightRef"
  | "rowActionsMenuMapRef"
  | "rowElementMapRef"
  | "selectAllRef"
  | "selectedIdsRef"
  | "selectionTabArmedRef"
  | "tableFocusAnchorRef"
  | "tableScreenRef"
  | "tableShellRef"
>;

type ShortcutCallbackOptions = Pick<
  ShortcutOptions,
  | "announceReorderBlock"
  | "cancelCollectionRename"
  | "clearRowCursor"
  | "clearSelection"
  | "findHandleShortcut"
  | "focusFilterBar"
  | "focusRowByNoteId"
  | "focusTableAnchor"
>;

type ShortcutActionOptions = Pick<
  ShortcutOptions,
  | "handleCopyNoteDetails"
  | "handleDeleteNote"
  | "handleKeyboardReorder"
  | "moveRowFocus"
  | "openCreateNote"
  | "openCreateNoteAfter"
  | "openEditor"
  | "openSlideshow"
>;

type ShortcutEditOptions = Pick<
  ShortcutOptions,
  | "pageTable"
  | "panColumnsBy"
  | "panColumnsToEdge"
  | "setConditions"
  | "setShowShortcutsHelp"
  | "startCollectionRename"
>;

type ShortcutStateOptions = Pick<
  ShortcutOptions,
  | "activeNoteId"
  | "canRenameCollection"
  | "canReorder"
  | "editorOverlayOpen"
  | "hasActiveFilters"
  | "isCollectionEditing"
  | "isNewCollection"
  | "noCollections"
  | "onCancelCollectionEdit"
  | "renamingCollection"
  | "reorderHint"
  | "reorderRail"
  | "savingCollectionRename"
  | "showShortcutsHelp"
  | "slideshowRouteActive"
>;

type ShortcutDataOptions = Pick<
  ShortcutOptions,
  "collection" | "collectionId" | "orderedNotes"
>;

const { makeCollection, makeNote } = fixturesModule,
  shortcutReferenceOptions =
    function shortcutReferenceOptions(): ShortcutReferenceOptions {
      return {
        bulkBarRef: { current: document.createElement("div") },
        confirmOpenRef: { current: false },
        escapeResumeNoteIdRef: { current: undefined },
        focusedRowIdRef: { current: undefined as number | undefined },
        reorderSaveInFlightRef: { current: false },
        rowActionsMenuMapRef: {
          current: new Map<number, TableViewTypes.ActionsMenuHandle>(),
        },
        rowElementMapRef: { current: new Map<number, LockedHTMLElement>() },
        selectAllRef: { current: document.createElement("input") },
        selectedIdsRef: { current: [] as number[] },
        selectionTabArmedRef: { current: false },
        tableFocusAnchorRef: { current: document.createElement("div") },
        tableScreenRef: { current: document.createElement("div") },
        tableShellRef: { current: document.createElement("div") },
      };
    },
  shortcutCallbackOptions =
    function shortcutCallbackOptions(): ShortcutCallbackOptions {
      return {
        announceReorderBlock: vi.fn<(message: string | undefined) => void>(),
        cancelCollectionRename: vi.fn<() => void>(),
        clearRowCursor: vi.fn<() => void>(),
        clearSelection: vi.fn<() => void>(),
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
      };
    },
  shortcutActionOptions =
    function shortcutActionOptions(): ShortcutActionOptions {
      return {
        handleCopyNoteDetails: vi.fn<(note: DomainTypes.Note) => void>(),
        handleDeleteNote: vi.fn<(noteId: number) => Promise<boolean>>(
          async () => {
            await Promise.resolve();
            return true;
          },
        ),
        handleKeyboardReorder: vi.fn<(direction: number) => void>(),
        moveRowFocus:
          vi.fn<
            (offset: number, onAfterFocus?: (noteId: number) => void) => void
          >(),
        openCreateNote: vi.fn<() => void>(),
        openCreateNoteAfter: vi.fn<(referenceNoteId: number) => void>(),
        openEditor: vi.fn<(noteId: number) => void>(),
        openSlideshow: vi.fn<(noteId?: number) => void>(),
      };
    },
  shortcutEditOptions = function shortcutEditOptions(): ShortcutEditOptions {
    return {
      pageTable:
        vi.fn<
          (direction: number, onAfterFocus?: (noteId: number) => void) => void
        >(),
      panColumnsBy: vi.fn(() => false),
      panColumnsToEdge: vi.fn(() => false),
      setConditions:
        vi.fn<
          Dispatch<SetStateAction<readonly DomainTypes.FilterCondition[]>>
        >(),
      setShowShortcutsHelp: vi.fn<(isOpen: boolean) => void>(),
      startCollectionRename: vi.fn<() => void>(),
    };
  },
  shortcutStateOptions = function shortcutStateOptions(): ShortcutStateOptions {
    return {
      activeNoteId: undefined,
      canRenameCollection: false,
      canReorder: false,
      editorOverlayOpen: false,
      hasActiveFilters: false,
      isCollectionEditing: false,
      isNewCollection: false,
      noCollections: false,
      onCancelCollectionEdit: undefined,
      renamingCollection: false,
      reorderHint: undefined,
      reorderRail: false,
      savingCollectionRename: false,
      showShortcutsHelp: false,
      slideshowRouteActive: false,
    };
  },
  shortcutDataOptions = function shortcutDataOptions(): ShortcutDataOptions {
    const note = makeNote({ id: 1 });
    return {
      collection: makeCollection({ id: 1 }),
      collectionId: 1,
      orderedNotes: [note],
    };
  },
  makeOptions = function makeOptions(
    overrides: Readonly<Partial<ShortcutOptions>> = {},
  ): ShortcutOptions {
    return {
      ...shortcutReferenceOptions(),
      ...shortcutCallbackOptions(),
      ...shortcutActionOptions(),
      ...shortcutEditOptions(),
      ...shortcutStateOptions(),
      ...shortcutDataOptions(),
      ...overrides,
    };
  },
  moduleExports = {
    makeOptions,
  };

export default moduleExports;
