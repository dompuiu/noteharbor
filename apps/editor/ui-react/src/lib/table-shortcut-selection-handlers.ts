// Table selection, row-escape and header key handlers for the window keydown
// Listener.
import type TableShortcutTypes from "./table-shortcut-types";
import editableElementModule from "./editable-element";
import tableShortcutActionsModule from "./table-shortcut-actions";
import tableShortcutNavigationModule from "./table-shortcut-navigation";

type SelectionKeyHandlers = TableShortcutTypes["selectionKeyHandlers"];
type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];
type KeyContext = TableShortcutTypes["keyContext"];
type SelectionEscapeTarget = TableShortcutTypes["selectionEscapeTarget"];

interface SelectionEscapeClassification {
  readonly isPageBackgroundFocused: boolean;
  readonly targets: SelectionEscapeTarget;
}

const { isEditableElement } = editableElementModule,
  {
    applySelectionEscape,
    classifySelectionEscapeTarget,
    isSelectionEscapeSurface,
  } = tableShortcutActionsModule,
  {
    doesHandleEscapeResumeKey,
    doesHandleRowEdgeKey,
    doesHandleRowPageKey,
    doesHandleRowStepKey,
    isPageBackgroundTarget,
  } = tableShortcutNavigationModule,
  armSelectionTabForRowMove = function armSelectionTabForRowMove(
    options: UseTableShortcutsOptions,
    noteId: number | undefined,
  ): void {
    if (noteId === undefined || options.selectedIdsRef.current.length === 0) {
      return;
    }
    Reflect.set(options.selectionTabArmedRef, "current", true);
  },
  createArmSelectionTab = function createArmSelectionTab(
    options: UseTableShortcutsOptions,
  ): (noteId: number | undefined) => void {
    return armSelectionTabForRowMove.bind(undefined, options);
  },
  doesHandleRowStepOrPage = function doesHandleRowStepOrPage(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    armSelectionTab: (noteId: number | undefined) => void,
  ): boolean {
    return (
      doesHandleRowStepKey({
        armSelectionTabForRowMove: armSelectionTab,
        event,
        moveRowFocus: options.moveRowFocus,
      }) ||
      doesHandleRowPageKey({
        armSelectionTabForRowMove: armSelectionTab,
        event,
        pageTable: options.pageTable,
      })
    );
  },
  doesHandleRowEdge = function doesHandleRowEdge(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    armSelectionTab: (noteId: number | undefined) => void,
  ): boolean {
    return doesHandleRowEdgeKey({
      armSelectionTabForRowMove: armSelectionTab,
      event,
      focusRowByNoteId: options.focusRowByNoteId,
      orderedNotes: options.orderedNotes,
    });
  },
  doesRowNavigation = function doesRowNavigation(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    const armSelectionTab = createArmSelectionTab(options);
    return (
      doesHandleEscapeResumeKey({
        escapeResumeNoteIdRef: options.escapeResumeNoteIdRef,
        event,
        focusRowByNoteId: options.focusRowByNoteId,
        tableFocusAnchorRef: options.tableFocusAnchorRef,
      }) ||
      doesHandleRowStepOrPage(options, event, armSelectionTab) ||
      doesHandleRowEdge(options, event, armSelectionTab)
    );
  },
  // Escape anywhere in a row, its controls, or its checkbox drops focus to the
  // Anchor; menus owning Escape stop it before this runs.
  doesRowEscape = function doesRowEscape(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (
      event.key !== "Escape" ||
      !(event.target instanceof HTMLElement) ||
      !event.target.closest("tr.table-row-link")
    ) {
      return false;
    }
    event.preventDefault();
    options.focusTableAnchor();
    options.clearRowCursor();
    return true;
  },
  // The bar unmounts with the selection, so return focus before it goes: keep
  // The active row cursor when it still exists, otherwise resume or the anchor.
  focusBulkBarExitTarget = function focusBulkBarExitTarget(
    options: UseTableShortcutsOptions,
    mouseOnlyResumeId: number | undefined,
  ): void {
    let cursorId: number | undefined = options.activeNoteId;
    if (
      options.activeNoteId === undefined ||
      options.orderedNotes.every((note) => note.id !== options.activeNoteId)
    ) {
      cursorId = undefined;
    }
    if (cursorId !== undefined) {
      options.focusRowByNoteId(cursorId);
      return;
    }
    if (mouseOnlyResumeId !== undefined) {
      Reflect.set(options.escapeResumeNoteIdRef, "current", mouseOnlyResumeId);
    }
    options.focusTableAnchor();
  },
  createFocusBulkBarExitTarget = function createFocusBulkBarExitTarget(
    options: UseTableShortcutsOptions,
  ): (mouseOnlyResumeId: number | undefined) => void {
    return focusBulkBarExitTarget.bind(undefined, options);
  },
  selectionEscapeElement = function selectionEscapeElement(
    event: LockedDOMKeyboardEvent,
  ): Element | undefined {
    if (!(event.target instanceof Element)) {
      return undefined;
    }
    return event.target;
  },
  isEditableSelectionTarget = function isEditableSelectionTarget(
    target: LockedElement,
  ): boolean {
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      return false;
    }
    return isEditableElement(target);
  },
  selectionEscapeTargetFor = function selectionEscapeTargetFor(
    options: UseTableShortcutsOptions,
    target: LockedElement,
  ): SelectionEscapeClassification {
    return {
      isPageBackgroundFocused: isPageBackgroundTarget(target),
      targets: classifySelectionEscapeTarget({
        selectAllRef: options.selectAllRef,
        tableFocusAnchorRef: options.tableFocusAnchorRef,
        tableScreenRef: options.tableScreenRef,
        tableShellRef: options.tableShellRef,
        target,
      }),
    };
  },
  applySelectionEscapeFromEvent = function applySelectionEscapeFromEvent(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    classification: SelectionEscapeClassification,
  ): void {
    applySelectionEscape({
      activeNoteId: options.activeNoteId,
      clearSelection: options.clearSelection,
      escapeResumeNoteIdRef: options.escapeResumeNoteIdRef,
      event,
      focusBulkBarExitTarget: createFocusBulkBarExitTarget(options),
      focusTableAnchor: options.focusTableAnchor,
      isPageBackgroundFocused: classification.isPageBackgroundFocused,
      selectedIdsRef: options.selectedIdsRef,
      target: classification.targets,
    });
  },
  doesApplySelectionSurface = function doesApplySelectionSurface(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    classification: SelectionEscapeClassification,
  ): boolean {
    if (!isSelectionEscapeSurface(classification.targets)) {
      return false;
    }
    applySelectionEscapeFromEvent(options, event, classification);
    return true;
  },
  // Selection Escape only responds on surfaces that belong to the table, and
  // Text fields keep their own Escape.
  doesSelectionEscape = function doesSelectionEscape(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (event.key !== "Escape" || options.selectedIdsRef.current.length === 0) {
      return false;
    }
    const selectionTarget = selectionEscapeElement(event);
    if (!selectionTarget || isEditableSelectionTarget(selectionTarget)) {
      return false;
    }
    return doesApplySelectionSurface(
      options,
      event,
      selectionEscapeTargetFor(options, selectionTarget),
    );
  },
  isTabToBulkBarEvent = function isTabToBulkBarEvent(
    options: UseTableShortcutsOptions,
    context: KeyContext,
  ): boolean {
    return (
      context.event.key === "Tab" &&
      !context.event.shiftKey &&
      context.tableKeysActive &&
      context.event.target instanceof Node &&
      options.tableShellRef.current?.contains(context.event.target) === true &&
      options.selectionTabArmedRef.current &&
      options.selectedIdsRef.current.length > 0
    );
  },
  // The selection bar is the front of the table's tab cycle while armed.
  doesTabToBulkBar = function doesTabToBulkBar(
    options: UseTableShortcutsOptions,
    context: KeyContext,
  ): boolean {
    if (!isTabToBulkBarEvent(options, context)) {
      return false;
    }
    const firstBarItem = options.bulkBarRef.current?.querySelector(
      "button:not([disabled]):not([tabindex='-1'])",
    );

    if (!(firstBarItem instanceof HTMLElement)) {
      return false;
    }
    context.event.preventDefault();
    Reflect.set(options.selectionTabArmedRef, "current", false);
    firstBarItem.focus();
    return true;
  },
  isHeaderEscapeEvent = function isHeaderEscapeEvent(
    context: KeyContext,
  ): boolean {
    return (
      context.event.key === "Escape" &&
      (context.editable || context.tableCheckboxFocused) &&
      context.event.target instanceof Element &&
      Boolean(context.event.target.closest("thead"))
    );
  },
  focusHeaderEscapeFallback = function focusHeaderEscapeFallback(
    options: UseTableShortcutsOptions,
  ): void {
    if (options.orderedNotes.length > 0) {
      options.focusRowByNoteId(options.orderedNotes[0].id);
      return;
    }
    options.focusTableAnchor();
    options.clearRowCursor();
  },
  doesHeaderEscape = function doesHeaderEscape(
    options: UseTableShortcutsOptions,
    context: KeyContext,
  ): boolean {
    if (!isHeaderEscapeEvent(context)) {
      return false;
    }
    context.event.preventDefault();
    focusHeaderEscapeFallback(options);
    return true;
  },
  createSelectionKeyHandlers = function createSelectionKeyHandlers(
    options: UseTableShortcutsOptions,
  ): SelectionKeyHandlers {
    return {
      doesHandleHeaderEscape: doesHeaderEscape.bind(undefined, options),
      doesHandleRowEscape: doesRowEscape.bind(undefined, options),
      doesHandleRowNavigation: doesRowNavigation.bind(undefined, options),
      doesHandleSelectionEscape: doesSelectionEscape.bind(undefined, options),
      doesHandleTabToBulkBar: doesTabToBulkBar.bind(undefined, options),
    };
  },
  tableShortcutSelectionHandlersModule = {
    createSelectionKeyHandlers,
  };

export default tableShortcutSelectionHandlersModule;
