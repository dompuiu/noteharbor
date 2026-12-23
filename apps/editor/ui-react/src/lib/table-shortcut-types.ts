// Shared option and handler shapes for the Table screen's window-level shortcut
// Modules.
import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

// The window-level shortcut handler for the Table screen. It owns no state: the
// Screen passes the current view, refs and handlers, and the module decides
// Which key belongs to which surface. Decomposed into one function per key
// Group so each rule stays readable.
interface UseTableShortcutsOptions {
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
    options?: { readonly after?: () => void; readonly pinToTop?: boolean },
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

interface KeyContext {
  readonly editable: boolean;
  readonly event: LockedDOMKeyboardEvent;
  readonly tableCheckboxFocused: boolean;
  readonly tableKeysActive: boolean;
}

interface ColumnDirection {
  readonly pointsToEnd: boolean;
  readonly pointsToStart: boolean;
}

interface EscapeResumeNavigationOptions {
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly event: LockedDOMKeyboardEvent;
  readonly focusRowByNoteId: UseTableShortcutsOptions["focusRowByNoteId"];
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

interface RowStepKeyOptions {
  readonly armSelectionTabForRowMove: (noteId: number | undefined) => void;
  readonly event: LockedDOMKeyboardEvent;
  readonly moveRowFocus: UseTableShortcutsOptions["moveRowFocus"];
}

interface RowPageKeyOptions {
  readonly armSelectionTabForRowMove: (noteId: number | undefined) => void;
  readonly event: LockedDOMKeyboardEvent;
  readonly pageTable: UseTableShortcutsOptions["pageTable"];
}

interface FocusEdgeRowOptions {
  readonly armSelectionTabForRowMove: (noteId: number | undefined) => void;
  readonly focusRowByNoteId: UseTableShortcutsOptions["focusRowByNoteId"];
  readonly key: string;
  readonly orderedNotes: readonly DomainTypes.Note[];
}

interface RowEdgeKeyOptions {
  readonly armSelectionTabForRowMove: (noteId: number | undefined) => void;
  readonly event: LockedDOMKeyboardEvent;
  readonly focusRowByNoteId: UseTableShortcutsOptions["focusRowByNoteId"];
  readonly orderedNotes: readonly DomainTypes.Note[];
}

interface SelectionEscapeTargetOptions {
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableScreenRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableShellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly target: LockedElement;
}

interface SelectionEscapeTarget {
  readonly inBulkBar: boolean;
  readonly inRow: boolean;
  readonly isSelectAll: boolean;
  readonly isOnAnchor: boolean;
  readonly onScreenChrome: boolean;
}

interface ApplySelectionEscapeOptions {
  readonly activeNoteId: number | undefined;
  readonly clearSelection: () => void;
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly event: LockedDOMKeyboardEvent;
  readonly focusBulkBarExitTarget: (
    mouseOnlyResumeId: number | undefined,
  ) => void;
  readonly focusTableAnchor: () => void;
  readonly isPageBackgroundFocused: boolean;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
  readonly target: SelectionEscapeTarget;
}

interface ReorderShortcutOptions {
  readonly context: KeyContext;
  readonly event: LockedDOMKeyboardEvent;
}

interface ApplyFocusedRowShortcutOptions {
  readonly event: LockedDOMKeyboardEvent;
  readonly focusedNote: DomainTypes.Note;
  readonly handleCopyNoteDetails: UseTableShortcutsOptions["handleCopyNoteDetails"];
  readonly handleDeleteNote: UseTableShortcutsOptions["handleDeleteNote"];
  readonly openEditor: UseTableShortcutsOptions["openEditor"];
  readonly openSlideshow: UseTableShortcutsOptions["openSlideshow"];
  readonly isRowCheckboxFocused: boolean;
}

interface DispatchGlobalTableKeyOptions {
  readonly buildKeyContext: (event: LockedDOMKeyboardEvent) => KeyContext;
  readonly columnDirection: (event: LockedDOMKeyboardEvent) => ColumnDirection;
  readonly event: LockedDOMKeyboardEvent;
  readonly doesHandleFocusEscapes: (context: KeyContext) => boolean;
  readonly doesHandleOwnedKeys: (
    context: KeyContext,
    direction: ColumnDirection,
  ) => boolean;
  readonly doesHandlePageKeys: (context: KeyContext) => boolean;
  readonly handleRowKeys: (
    event: LockedDOMKeyboardEvent,
    context: KeyContext,
  ) => void;
  readonly doesHandleTableNavigation: (
    context: KeyContext,
    direction: ColumnDirection,
  ) => boolean;
}

interface SelectionKeyHandlers {
  readonly doesHandleHeaderEscape: (context: KeyContext) => boolean;
  readonly doesHandleRowEscape: (event: LockedDOMKeyboardEvent) => boolean;
  readonly doesHandleRowNavigation: (event: LockedDOMKeyboardEvent) => boolean;
  readonly doesHandleSelectionEscape: (
    event: LockedDOMKeyboardEvent,
  ) => boolean;
  readonly doesHandleTabToBulkBar: (context: KeyContext) => boolean;
}

interface ColumnKeyHandlers {
  readonly buildKeyContext: (event: LockedDOMKeyboardEvent) => KeyContext;
  readonly columnDirection: (event: LockedDOMKeyboardEvent) => ColumnDirection;
  readonly doesHandleAnchorEscape: (event: LockedDOMKeyboardEvent) => boolean;
  readonly doesHandleColumnJump: (
    context: KeyContext,
    direction: ColumnDirection,
  ) => boolean;
  readonly doesHandlePlainColumnPan: (
    event: LockedDOMKeyboardEvent,
    direction: ColumnDirection,
  ) => boolean;
  readonly doesHandleRenameEscape: (event: LockedDOMKeyboardEvent) => boolean;
  readonly doesHandleReorderShortcut: (context: KeyContext) => boolean;
  readonly resetEscapeResume: (event: LockedDOMKeyboardEvent) => void;
}

interface RowKeyHandlers {
  readonly handleRowKeys: (
    event: LockedDOMKeyboardEvent,
    context: KeyContext,
  ) => void;
}

export default interface TableShortcutTypes {
  readonly applyFocusedRowShortcutOptions: ApplyFocusedRowShortcutOptions;
  readonly applySelectionEscapeOptions: ApplySelectionEscapeOptions;
  readonly columnDirection: ColumnDirection;
  readonly columnKeyHandlers: ColumnKeyHandlers;
  readonly dispatchGlobalTableKeyOptions: DispatchGlobalTableKeyOptions;
  readonly escapeResumeNavigationOptions: EscapeResumeNavigationOptions;
  readonly focusEdgeRowOptions: FocusEdgeRowOptions;
  readonly keyContext: KeyContext;
  readonly reorderShortcutOptions: ReorderShortcutOptions;
  readonly rowEdgeKeyOptions: RowEdgeKeyOptions;
  readonly rowKeyHandlers: RowKeyHandlers;
  readonly rowPageKeyOptions: RowPageKeyOptions;
  readonly rowStepKeyOptions: RowStepKeyOptions;
  readonly selectionEscapeTarget: SelectionEscapeTarget;
  readonly selectionEscapeTargetOptions: SelectionEscapeTargetOptions;
  readonly selectionKeyHandlers: SelectionKeyHandlers;
  readonly useTableShortcutsOptions: UseTableShortcutsOptions;
}
