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
  // A mouse-made selection has no painted row cursor, but the last
  // Clicked checkbox still holds focus. Remember that row so the next
  // Arrow press can paint it once the user is back on the keyboard.
  focusSelectionEscapeTarget = function focusSelectionEscapeTarget(
    options: ApplySelectionEscapeOptions,
    mouseOnlyResumeId: number | undefined,
  ): void {
    if (options.target.inBulkBar) {
      options.focusBulkBarExitTarget(mouseOnlyResumeId);
      return;
    }
    if (mouseOnlyResumeId !== undefined && !options.target.isSelectAll) {
      Reflect.set(options.escapeResumeNoteIdRef, "current", mouseOnlyResumeId);
    }
    if (
      options.isPageBackgroundFocused ||
      (options.target.inRow && mouseOnlyResumeId !== undefined)
    ) {
      options.focusTableAnchor();
    }
  },
  applySelectionEscape = function applySelectionEscape(
    options: ApplySelectionEscapeOptions,
  ): void {
    const mouseOnlyResumeId = mouseOnlyResumeNoteId(
      options.activeNoteId,
      options.selectedIdsRef,
    );

    options.event.preventDefault();
    options.clearSelection();
    focusSelectionEscapeTarget(options, mouseOnlyResumeId);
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
  focusedRowEnterShortcut = function focusedRowEnterShortcut(
    options: ApplyFocusedRowShortcutOptions,
  ): (() => void) | undefined {
    if (!options.isRowCheckboxFocused || options.event.key !== "Enter") {
      return undefined;
    }
    return (): void => {
      options.openSlideshow(options.focusedNote.id);
    };
  },
  focusedRowLetterShortcut = function focusedRowLetterShortcut(
    options: ApplyFocusedRowShortcutOptions,
  ): (() => void) | undefined {
    if (options.event.key === "e") {
      return (): void => {
        options.openEditor(options.focusedNote.id);
      };
    }
    if (options.event.key === "d") {
      return (): void => {
        void options.handleDeleteNote(options.focusedNote.id);
      };
    }
    if (options.event.key === "c") {
      return (): void => {
        options.handleCopyNoteDetails(options.focusedNote);
      };
    }
    return undefined;
  },
  focusedRowShortcutFor = function focusedRowShortcutFor(
    options: ApplyFocusedRowShortcutOptions,
  ): (() => void) | undefined {
    return (
      focusedRowEnterShortcut(options) ?? focusedRowLetterShortcut(options)
    );
  },
  // Enter on a row checkbox opens the note, matching Enter on the row
  // Itself. The checkbox's own Space keeps toggling the selection.
  doesApplyFocusedRowShortcut = function doesApplyFocusedRowShortcut(
    options: ApplyFocusedRowShortcutOptions,
  ): boolean {
    const action = focusedRowShortcutFor(options);

    if (!action) {
      return false;
    }
    return doesConsumeFocusedRowShortcut(options.event, action);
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
  dispatchGlobalTableKey = function dispatchGlobalTableKey(
    options: DispatchGlobalTableKeyOptions,
  ): void {
    const context = options.buildKeyContext(options.event),
      direction = options.columnDirection(options.event);

    if (
      options.doesHandleOwnedKeys(context, direction) ||
      options.doesHandlePageKeys(context) ||
      options.doesHandleFocusEscapes(context) ||
      options.doesHandleTableNavigation(context, direction)
    ) {
      return;
    }
    options.handleRowKeys(options.event, context);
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
