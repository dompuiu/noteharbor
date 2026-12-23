// Selection-escape, reorder, focused-row, help and dispatch helpers for the
// Table screen's window-level shortcut handler.
import type TableShortcutTypes from "./table-shortcut-types";
import tableShortcutNavigationModule from "./table-shortcut-navigation";

type ApplyFocusedRowShortcutOptions =
  TableShortcutTypes["applyFocusedRowShortcutOptions"];
type ApplySelectionEscapeOptions =
  TableShortcutTypes["applySelectionEscapeOptions"];
type DispatchGlobalTableKeyOptions =
  TableShortcutTypes["dispatchGlobalTableKeyOptions"];
type KeyContext = TableShortcutTypes["keyContext"];
type ReorderShortcutOptions = TableShortcutTypes["reorderShortcutOptions"];
type SelectionEscapeTarget = TableShortcutTypes["selectionEscapeTarget"];
type SelectionEscapeTargetOptions =
  TableShortcutTypes["selectionEscapeTargetOptions"];

const { doesOverlayOwnReorderKeys, isScreenChromeTarget } =
    tableShortcutNavigationModule,
  classifySelectionEscapeTarget = function classifySelectionEscapeTarget({
    selectAllRef,
    tableFocusAnchorRef,
    tableScreenRef,
    tableShellRef,
    target,
  }: SelectionEscapeTargetOptions): SelectionEscapeTarget {
    return {
      inBulkBar: Boolean(target.closest(".table-bulk-bar")),
      inRow: Boolean(target.closest("tr.table-row-link")),
      isOnAnchor: target === tableFocusAnchorRef.current,
      isSelectAll: target === selectAllRef.current,
      onScreenChrome: isScreenChromeTarget(
        target,
        tableScreenRef,
        tableShellRef,
      ),
    };
  },
  isSelectionEscapeSurface = function isSelectionEscapeSurface(
    target: SelectionEscapeTarget,
  ): boolean {
    return (
      target.inBulkBar ||
      target.inRow ||
      target.isSelectAll ||
      target.isOnAnchor ||
      target.onScreenChrome
    );
  },
  mouseOnlyResumeNoteId = function mouseOnlyResumeNoteId(
    activeNoteId: number | undefined,
    selectedIdsReference: LockedReferenceObject<readonly number[]>,
  ): number | undefined {
    if (activeNoteId !== undefined) {
      return undefined;
    }
    return selectedIdsReference.current.at(-1) ?? undefined;
  },
  applySelectionEscape = function applySelectionEscape({
    activeNoteId,
    clearSelection,
    escapeResumeNoteIdRef,
    event,
    focusBulkBarExitTarget,
    focusTableAnchor,
    isPageBackgroundFocused,
    selectedIdsRef,
    target,
  }: ApplySelectionEscapeOptions): void {
    const mouseOnlyResumeId = mouseOnlyResumeNoteId(
      activeNoteId,
      selectedIdsRef,
    );

    event.preventDefault();
    clearSelection();

    if (target.inBulkBar) {
      focusBulkBarExitTarget(mouseOnlyResumeId);
      return;
    }

    // A mouse-made selection has no painted row cursor, but the last
    // Clicked checkbox still holds focus. Remember that row so the next
    // Arrow press can paint it once the user is back on the keyboard.
    if (mouseOnlyResumeId !== undefined && !target.isSelectAll) {
      Reflect.set(escapeResumeNoteIdRef, "current", mouseOnlyResumeId);
    }

    if (
      isPageBackgroundFocused ||
      (target.inRow && mouseOnlyResumeId !== undefined)
    ) {
      focusTableAnchor();
    }
  },
  reorderDirectionFor = function reorderDirectionFor(
    event: LockedDOMKeyboardEvent,
  ): number | undefined {
    if (event.key === "ArrowUp") {
      return -1;
    }
    if (event.key === "ArrowDown") {
      return 1;
    }
    return undefined;
  },
  isReorderShortcutEligible = function isReorderShortcutEligible(
    context: KeyContext,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      context.tableKeysActive &&
      event.altKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !context.editable &&
      event.target instanceof Element &&
      Boolean(event.target.closest("tr.table-row-link")) &&
      !doesOverlayOwnReorderKeys(event.target)
    );
  },
  reorderShortcutDirection = function reorderShortcutDirection({
    context,
    event,
  }: ReorderShortcutOptions): number | undefined {
    const direction = reorderDirectionFor(event);

    if (direction === undefined || !isReorderShortcutEligible(context, event)) {
      return undefined;
    }

    return direction;
  },
  doesConsumeFocusedRowShortcut = function doesConsumeFocusedRowShortcut(
    event: LockedDOMKeyboardEvent,
    action: () => void,
  ): boolean {
    event.preventDefault();
    action();
    return true;
  },
  doesApplyFocusedRowShortcut = function doesApplyFocusedRowShortcut({
    event,
    focusedNote,
    handleCopyNoteDetails,
    handleDeleteNote,
    openEditor,
    openSlideshow,
    isRowCheckboxFocused,
  }: ApplyFocusedRowShortcutOptions): boolean {
    // Enter on a row checkbox opens the note, matching Enter on the row
    // Itself. The checkbox's own Space keeps toggling the selection.
    if (isRowCheckboxFocused && event.key === "Enter") {
      return doesConsumeFocusedRowShortcut(event, () => {
        openSlideshow(focusedNote.id);
      });
    }

    if (event.key === "e") {
      return doesConsumeFocusedRowShortcut(event, () => {
        openEditor(focusedNote.id);
      });
    }

    if (event.key === "d") {
      return doesConsumeFocusedRowShortcut(event, () => {
        void handleDeleteNote(focusedNote.id);
      });
    }

    if (event.key === "c") {
      return doesConsumeFocusedRowShortcut(event, () => {
        handleCopyNoteDetails(focusedNote);
      });
    }

    return false;
  },
  doesHandleShortcutHelpKey = function doesHandleShortcutHelpKey(
    context: KeyContext,
    setShowShortcutsHelp: (isOpen: boolean) => void,
  ): boolean {
    if (context.editable || context.event.key !== "?") {
      return false;
    }

    context.event.preventDefault();
    setShowShortcutsHelp(true);
    return true;
  },
  dispatchGlobalTableKey = function dispatchGlobalTableKey({
    buildKeyContext,
    columnDirection,
    event,
    doesHandleFocusEscapes,
    doesHandleOwnedKeys,
    doesHandlePageKeys,
    handleRowKeys,
    doesHandleTableNavigation,
  }: DispatchGlobalTableKeyOptions): void {
    const context = buildKeyContext(event),
      direction = columnDirection(event);

    if (
      doesHandleOwnedKeys(context, direction) ||
      doesHandlePageKeys(context) ||
      doesHandleFocusEscapes(context) ||
      doesHandleTableNavigation(context, direction)
    ) {
      return;
    }

    handleRowKeys(event, context);
  },
  tableShortcutActionsModule = {
    applySelectionEscape,
    classifySelectionEscapeTarget,
    dispatchGlobalTableKey,
    doesApplyFocusedRowShortcut,
    doesConsumeFocusedRowShortcut,
    doesHandleShortcutHelpKey,
    isReorderShortcutEligible,
    isSelectionEscapeSurface,
    mouseOnlyResumeNoteId,
    reorderDirectionFor,
    reorderShortcutDirection,
  };

export default tableShortcutActionsModule;
