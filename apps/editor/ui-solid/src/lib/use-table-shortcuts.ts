/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Shortcut dispatcher keeps the window key map and its per-key guards together for the table screen. */
import { type Accessor, onSettled } from "solid-js";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface FilterBarFocus {
  readonly focus: () => void;
}

interface TableShortcutsOptions {
  readonly allowCreateNote: Accessor<boolean>;
  readonly bulkBarRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly canRenameCollection?: Accessor<boolean>;
  readonly canReorder: Accessor<boolean>;
  readonly cancelCollectionRename?: () => void;
  readonly clearFilters: () => void;
  readonly clearRowCursor: () => void;
  readonly clearSelection: () => void;
  readonly columnPan: TableViewTypes.ColumnPan;
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly copyNote: (note: DomainTypes.Note) => void;
  readonly cursor: TableViewTypes.TableCursor;
  readonly deleteNote: (noteId: number) => void;
  readonly editorOverlayOpen: Accessor<boolean>;
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly filterBarRef: LockedReferenceObject<FilterBarFocus | null>;
  readonly find: TableViewTypes.TableFindController;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    options?: TableViewTypes.TableRowFocusOptions,
  ) => void;
  readonly focusTableAnchor: () => void;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly hasActiveFilters: Accessor<boolean>;
  readonly isCollectionEditing?: Accessor<boolean>;
  readonly onCancelCollectionEdit?: () => void;
  readonly onKeyboardReorder: (direction: number) => void;
  readonly onReorderBlock: (hint: string | undefined) => void;
  readonly renamingCollection?: Accessor<boolean>;
  readonly openCreateNote: () => void;
  readonly openCreateNoteAfter: (noteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly openSlideshow: (noteId?: number) => void;
  readonly orderedNotes: Accessor<readonly DomainTypes.Note[]>;
  readonly reorderHint: Accessor<string | undefined>;
  readonly reorderRail: Accessor<boolean>;
  readonly reorderSaveInFlightRef: LockedReferenceObject<boolean>;
  readonly rowActionsMenuMapRef: LockedReferenceObject<
    Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
  >;
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  readonly showShortcutsHelp: Accessor<boolean>;
  readonly savingCollectionRename?: Accessor<boolean>;
  readonly slideshowActive: Accessor<boolean>;
  readonly startCollectionRename?: () => void;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableScreenRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableShellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface KeyDownContext {
  readonly event: LockedDOMKeyboardEvent;
  readonly isEditable: boolean;
  readonly isPointingToEnd: boolean;
  readonly isPointingToStart: boolean;
  readonly isTableCheckboxFocused: boolean;
  readonly isTableKeysActive: boolean;
  readonly options: Readonly<TableShortcutsOptions>;
  readonly target: LockedEventTarget | null;
}

interface FocusedRowState {
  readonly element: HTMLElement | undefined;
  readonly focusedId: number | undefined;
  readonly isFocusWithin: boolean;
}

const MODAL_SELECTOR =
    "[role='dialog'], [role='alertdialog'], .edit-note-overlay, .slideshow-screen--overlay",
  COLUMN_SCROLL_STEP = 200,
  isEditableElement = function isEditableElement(target: unknown): boolean {
    return (
      target instanceof HTMLElement &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    );
  },
  doesOverlayOwnKeys = function doesOverlayOwnKeys(target: unknown): boolean {
    return (
      (target instanceof Element &&
        target.closest(
          "[role='dialog'], [role='menu'], [role='listbox'], .shortcuts-panel",
        ) !== null) ||
      document.querySelector("[role='menu'], [role='listbox']") !== null
    );
  },
  isSidebarTarget = function isSidebarTarget(target: unknown): boolean {
    return target instanceof Element && target.closest("#app-sidebar") !== null;
  },
  isPageBackground = function isPageBackground(
    target: LockedEventTarget | null | undefined,
  ): boolean {
    return target === document.body || target === document.documentElement;
  },
  isScreenChrome = function isScreenChrome(
    target: LockedEventTarget | null | undefined,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    if (isPageBackground(target)) {
      return true;
    }
    return (
      target instanceof Element &&
      options.tableScreenRef.current?.contains(target) === true &&
      (options.tableShellRef.current?.contains(target) !== true ||
        target.closest(".table-rail") !== null) &&
      target.closest(MODAL_SELECTOR) === null
    );
  },
  focusedRowElement = function focusedRowElement(
    options: Readonly<TableShortcutsOptions>,
    noteId: number | undefined,
  ): HTMLElement | undefined {
    if (noteId === undefined) {
      return undefined;
    }
    const element = options.cursor.rowElementMapRef.current.get(noteId);
    if (element instanceof HTMLElement) {
      return element;
    }
    return undefined;
  },
  armSelectionTab = function armSelectionTab(
    options: Readonly<TableShortcutsOptions>,
    noteId: number | undefined,
  ): void {
    if (noteId !== undefined && options.selectedIdsRef.current.length > 0) {
      Reflect.set(options.selectionTabArmedRef, "current", true);
    }
  },
  focusBulkExit = function focusBulkExit(
    options: Readonly<TableShortcutsOptions>,
    mouseOnlyResumeId: number | undefined,
  ): void {
    const active = options.cursor.activeNoteId();
    if (
      active !== undefined &&
      options.orderedNotes().some((note) => note.id === active)
    ) {
      options.focusRowByNoteId(active);
      return;
    }
    if (mouseOnlyResumeId !== undefined) {
      Reflect.set(options.escapeResumeNoteIdRef, "current", mouseOnlyResumeId);
    }
    options.focusTableAnchor();
  },
  isSelectionEscapeAllowed = function isSelectionEscapeAllowed(
    event: LockedDOMKeyboardEvent,
    target: LockedElement,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    if (event.key !== "Escape" || options.selectedIdsRef.current.length === 0) {
      return false;
    }
    if (
      target instanceof HTMLInputElement &&
      target.type !== "checkbox" &&
      isEditableElement(target)
    ) {
      return false;
    }
    if (isEditableElement(target) && !(target instanceof HTMLInputElement)) {
      return false;
    }
    return (
      target.closest(".table-bulk-bar") !== null ||
      target.closest("tr.table-row-link") !== null ||
      isScreenChrome(target, options) ||
      target === options.tableFocusAnchorRef.current ||
      target === options.selectAllRef.current
    );
  },
  selectionResumeId = function selectionResumeId(
    options: Readonly<TableShortcutsOptions>,
    active: number | undefined,
  ): number | undefined {
    if (active === undefined) {
      return options.selectedIdsRef.current.at(-1);
    }
    return undefined;
  },
  applySelectionEscape = function applySelectionEscape(
    event: LockedDOMKeyboardEvent,
    target: LockedElement,
    options: Readonly<TableShortcutsOptions>,
  ): void {
    const isInBulkBar = target.closest(".table-bulk-bar") !== null,
      isInRow = target.closest("tr.table-row-link") !== null,
      isOnAnchor = target === options.tableFocusAnchorRef.current,
      isSelectAll = target === options.selectAllRef.current,
      active = options.cursor.activeNoteId(),
      mouseOnly = selectionResumeId(options, active);
    options.clearSelection();
    if (isInBulkBar) {
      focusBulkExit(options, mouseOnly);
    } else {
      if (mouseOnly !== undefined && !isSelectAll) {
        Reflect.set(options.escapeResumeNoteIdRef, "current", mouseOnly);
      }
      if (
        isPageBackground(event.target) ||
        ((isInRow || isOnAnchor) && mouseOnly !== undefined)
      ) {
        options.focusTableAnchor();
      }
    }
  },
  didHandleSelectionEscape = function didHandleSelectionEscape(
    event: LockedDOMKeyboardEvent,
    target: LockedElement,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    if (!isSelectionEscapeAllowed(event, target, options)) {
      return false;
    }
    event.preventDefault();
    applySelectionEscape(event, target, options);
    return true;
  },
  isVerticalStepKey = function isVerticalStepKey(key: string): boolean {
    return ["ArrowDown", "ArrowUp", "j", "k"].includes(key);
  },
  didResumeRowFromAnchor = function didResumeRowFromAnchor(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    const resumeId = options.escapeResumeNoteIdRef.current;
    if (
      resumeId === undefined ||
      document.activeElement !== options.tableFocusAnchorRef.current ||
      event.shiftKey ||
      !isVerticalStepKey(event.key)
    ) {
      return false;
    }
    Reflect.set(options.escapeResumeNoteIdRef, "current", undefined);
    event.preventDefault();
    options.focusRowByNoteId(resumeId);
    return true;
  },
  rowStepForKey = function rowStepForKey(key: string): number {
    if (key === "ArrowDown" || key === "j") {
      return 1;
    }
    if (key === "ArrowUp" || key === "k") {
      return -1;
    }
    return 0;
  },
  pageStepForKey = function pageStepForKey(key: string): number {
    if (key === "PageDown") {
      return 1;
    }
    if (key === "PageUp") {
      return -1;
    }
    return 0;
  },
  edgeNote = function edgeNote(
    notes: readonly DomainTypes.Note[],
    isEnd: boolean,
  ): DomainTypes.Note | undefined {
    if (isEnd) {
      return notes.at(-1);
    }
    return notes.at(0);
  },
  didStepRowFocus = function didStepRowFocus(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    const step = rowStepForKey(event.key);
    if (step === 0) {
      return false;
    }
    event.preventDefault();
    options.cursor.moveRowFocus(step, {
      onAfterFocus: (noteId) => {
        armSelectionTab(options, noteId);
      },
      onBeforeFirst: () => {
        options.filterBarRef.current?.focus();
      },
    });
    return true;
  },
  didPageRowFocus = function didPageRowFocus(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    const page = pageStepForKey(event.key);
    if (page === 0) {
      return false;
    }
    event.preventDefault();
    options.cursor.pageRows(page, {
      onAfterFocus: (noteId) => {
        armSelectionTab(options, noteId);
      },
    });
    return true;
  },
  didEdgeRowFocus = function didEdgeRowFocus(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    if (event.key !== "Home" && event.key !== "End") {
      return false;
    }
    const note = edgeNote(options.orderedNotes(), event.key === "End");
    if (note !== undefined) {
      event.preventDefault();
      options.focusRowByNoteId(note.id, {
        after: (): void => {
          armSelectionTab(options, note.id);
        },
      });
    }
    return true;
  },
  didHandleRowNavigation = function didHandleRowNavigation(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    if (event.key === "Escape" || event.shiftKey) {
      return false;
    }
    if (
      didResumeRowFromAnchor(event, options) ||
      didStepRowFocus(event, options) ||
      didPageRowFocus(event, options)
    ) {
      return true;
    }
    return didEdgeRowFocus(event, options);
  },
  didHandleFindShortcut = function didHandleFindShortcut(
    context: Readonly<KeyDownContext>,
  ): boolean {
    return (
      context.isTableKeysActive &&
      !doesOverlayOwnKeys(context.target) &&
      context.options.find.handleShortcut(context.event)
    );
  },
  didHandleColumnEdge = function didHandleColumnEdge(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (
      !context.isTableKeysActive ||
      context.event.altKey ||
      context.isEditable ||
      (!context.isPointingToEnd && !context.isPointingToStart) ||
      (!context.event.metaKey &&
        !context.event.ctrlKey &&
        !context.event.shiftKey)
    ) {
      return false;
    }
    if (context.options.columnPan.panColumnsToEdge(context.isPointingToEnd)) {
      context.event.preventDefault();
    }
    return true;
  },
  didHandleEarlyShortcut = function didHandleEarlyShortcut(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (didHandleFindShortcut(context) || isSidebarTarget(context.target)) {
      return true;
    }
    return didHandleColumnEdge(context);
  },
  hasModifierKey = function hasModifierKey(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return event.metaKey || event.ctrlKey || event.altKey;
  },
  canReorderRow = function canReorderRow(
    context: Readonly<KeyDownContext>,
  ): boolean {
    return (
      context.isTableKeysActive &&
      context.event.altKey &&
      !context.event.metaKey &&
      !context.event.ctrlKey &&
      !context.event.shiftKey &&
      !context.isEditable &&
      (context.event.key === "ArrowUp" || context.event.key === "ArrowDown") &&
      context.target instanceof Element &&
      context.target.closest("tr.table-row-link") !== null &&
      !doesOverlayOwnKeys(context.target)
    );
  },
  reorderDirection = function reorderDirection(key: string): number {
    if (key === "ArrowUp") {
      return -1;
    }
    return 1;
  },
  handleReorderKey = function handleReorderKey(
    context: Readonly<KeyDownContext>,
  ): void {
    context.event.preventDefault();
    if (!context.options.reorderRail()) {
      context.options.onReorderBlock(context.options.reorderHint());
      return;
    }
    if (
      context.options.canReorder() ||
      context.options.reorderSaveInFlightRef.current
    ) {
      context.options.onKeyboardReorder(reorderDirection(context.event.key));
    }
  },
  didHandleModifierKey = function didHandleModifierKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (!hasModifierKey(context.event)) {
      return false;
    }
    if (canReorderRow(context)) {
      handleReorderKey(context);
    }
    return true;
  },
  didHandleHelpKey = function didHandleHelpKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (context.event.key !== "?" || context.isEditable) {
      return false;
    }
    context.event.preventDefault();
    context.options.setShowShortcutsHelp(true);
    return true;
  },
  didHandleFilterKey = function didHandleFilterKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (context.event.key !== "/" || context.isEditable) {
      return false;
    }
    context.event.preventDefault();
    context.options.filterBarRef.current?.focus();
    return true;
  },
  didHandleHelpOrFilterKey = function didHandleHelpOrFilterKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (didHandleHelpKey(context) || !context.isTableKeysActive) {
      return true;
    }
    return didHandleFilterKey(context);
  },
  didHandleSelectionEscapeKey = function didHandleSelectionEscapeKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    return (
      context.target instanceof Element &&
      didHandleSelectionEscape(context.event, context.target, context.options)
    );
  },
  didHandleRowEscapeKey = function didHandleRowEscapeKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (
      context.event.key !== "Escape" ||
      !(context.target instanceof Element) ||
      context.target.closest("tr.table-row-link") === null
    ) {
      return false;
    }
    context.event.preventDefault();
    context.options.focusTableAnchor();
    context.options.clearRowCursor();
    return true;
  },
  didHandleTabTrapKey = function didHandleTabTrapKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (
      context.event.key !== "Tab" ||
      context.event.shiftKey ||
      !(context.target instanceof Node) ||
      context.options.tableShellRef.current?.contains(context.target) !==
        true ||
      !context.options.selectionTabArmedRef.current ||
      context.options.selectedIdsRef.current.length === 0
    ) {
      return false;
    }
    const first = context.options.bulkBarRef.current?.querySelector(
      "button:not([disabled]):not([tabindex='-1'])",
    );
    if (first instanceof HTMLElement) {
      context.event.preventDefault();
      Reflect.set(context.options.selectionTabArmedRef, "current", false);
      first.focus();
      return true;
    }
    return false;
  },
  didHandleHeaderEscapeKey = function didHandleHeaderEscapeKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (
      context.event.key !== "Escape" ||
      (!context.isEditable && !context.isTableCheckboxFocused) ||
      !(context.target instanceof Element) ||
      context.target.closest("thead") === null
    ) {
      return false;
    }
    context.event.preventDefault();
    const first = context.options.orderedNotes().at(0);
    if (first === undefined) {
      context.options.focusTableAnchor();
      context.options.clearRowCursor();
    } else {
      context.options.focusRowByNoteId(first.id);
    }
    return true;
  },
  columnPanDelta = function columnPanDelta(isPointingToStart: boolean): number {
    if (isPointingToStart) {
      return -COLUMN_SCROLL_STEP;
    }
    return COLUMN_SCROLL_STEP;
  },
  didHandlePointingKey = function didHandlePointingKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (!context.isPointingToEnd && !context.isPointingToStart) {
      return false;
    }
    if (
      context.options.columnPan.panColumnsBy(
        columnPanDelta(context.isPointingToStart),
      )
    ) {
      context.event.preventDefault();
    }
    return true;
  },
  isBlurrableChromeTarget = function isBlurrableChromeTarget(
    target: LockedEventTarget | null,
    context: Readonly<KeyDownContext>,
  ): target is HTMLElement {
    const { options } = context;
    return (
      context.isTableKeysActive &&
      !context.isEditable &&
      target instanceof HTMLElement &&
      target !== document.body &&
      target !== document.documentElement &&
      target === document.activeElement &&
      target !== options.tableFocusAnchorRef.current &&
      isScreenChrome(target, options) &&
      !doesOverlayOwnKeys(target)
    );
  },
  clearFiltersOnEscape = function clearFiltersOnEscape(
    context: Readonly<KeyDownContext>,
    target: LockedEventTarget | null,
  ): void {
    const { event, options } = context;
    event.preventDefault();
    options.clearFilters();
    if (isPageBackground(target)) {
      options.focusTableAnchor();
    } else if (isBlurrableChromeTarget(target, context)) {
      target.blur();
      options.clearRowCursor();
    }
  },
  didHandleFilterEscapeKey = function didHandleFilterEscapeKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    const { event, options, target } = context;
    if (
      event.key !== "Escape" ||
      (target !== options.tableFocusAnchorRef.current &&
        !isScreenChrome(target, options))
    ) {
      return false;
    }
    if (options.hasActiveFilters()) {
      clearFiltersOnEscape(context, target);
    }
    return (
      target === options.tableFocusAnchorRef.current ||
      options.hasActiveFilters()
    );
  },
  didHandleNonEditableKeys = function didHandleNonEditableKeys(
    context: Readonly<KeyDownContext>,
  ): boolean {
    return (
      context.isEditable ||
      didHandleRowNavigation(context.event, context.options) ||
      didHandlePointingKey(context) ||
      didHandleFilterEscapeKey(context)
    );
  },
  focusedStateFor = function focusedStateFor(
    options: Readonly<TableShortcutsOptions>,
  ): FocusedRowState {
    const focusedId = options.focusedRowIdRef.current,
      element = focusedRowElement(options, focusedId);
    return {
      element,
      focusedId,
      isFocusWithin: element?.contains(document.activeElement) === true,
    };
  },
  didHandleRenameEscapeKey = function didHandleRenameEscapeKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    const { event, options } = context;
    if (event.key !== "Escape" || !(options.renamingCollection?.() ?? false)) {
      return false;
    }
    if (!(options.savingCollectionRename?.() ?? false)) {
      event.preventDefault();
      options.cancelCollectionRename?.();
    }
    return true;
  },
  didHandleCollectionEditEscape = function didHandleCollectionEditEscape(
    context: Readonly<KeyDownContext>,
  ): boolean {
    const { options } = context,
      state = focusedStateFor(options);
    if (
      context.event.key !== "Escape" ||
      context.isEditable ||
      !(options.isCollectionEditing?.() ?? false) ||
      options.onCancelCollectionEdit === undefined
    ) {
      return false;
    }
    if (state.isFocusWithin) {
      return false;
    }
    context.event.preventDefault();
    options.onCancelCollectionEdit();
    return true;
  },
  didHandleCollectionRenameKey = function didHandleCollectionRenameKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    const { options } = context,
      state = focusedStateFor(options);
    if (
      context.event.key !== "e" ||
      context.isEditable ||
      !(options.canRenameCollection?.() ?? false)
    ) {
      return false;
    }
    if (state.isFocusWithin) {
      return false;
    }
    context.event.preventDefault();
    options.startCollectionRename?.();
    return true;
  },
  didHandleCollectionShortcuts = function didHandleCollectionShortcuts(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (didHandleCollectionEditEscape(context)) {
      return true;
    }
    return didHandleCollectionRenameKey(context);
  },
  didHandleChromeEscapeKey = function didHandleChromeEscapeKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    const { event, options, target } = context;
    if (event.key !== "Escape" || !isBlurrableChromeTarget(target, context)) {
      return false;
    }
    event.preventDefault();
    target.blur();
    options.clearRowCursor();
    return true;
  },
  didHandleCreateNoteKey = function didHandleCreateNoteKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (context.event.key !== "a") {
      return false;
    }
    if (!context.options.allowCreateNote()) {
      return true;
    }
    context.event.preventDefault();
    const { focusedId, isFocusWithin } = focusedStateFor(context.options);
    if (isFocusWithin && focusedId !== undefined) {
      context.options.openCreateNoteAfter(focusedId);
    } else {
      context.options.openCreateNote();
    }
    return true;
  },
  openRowActionsMenu = function openRowActionsMenu(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
    focusedId: number,
  ): void {
    const menu = options.rowActionsMenuMapRef.current.get(focusedId);
    if (menu === undefined) {
      return;
    }
    event.preventDefault();
    menu.open();
  },
  didHandleRowActionsKey = function didHandleRowActionsKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    if (context.event.key !== "o") {
      return false;
    }
    const { focusedId, isFocusWithin } = focusedStateFor(context.options);
    if (!isFocusWithin || focusedId === undefined) {
      return false;
    }
    openRowActionsMenu(context.event, context.options, focusedId);
    return true;
  },
  isFocusedRowElement = function isFocusedRowElement(
    element: HTMLElement,
    isTableCheckboxFocused: boolean,
  ): boolean {
    return document.activeElement === element || isTableCheckboxFocused;
  },
  preventRowShortcut = function preventRowShortcut(
    event: LockedDOMKeyboardEvent,
    action: () => void,
  ): void {
    event.preventDefault();
    action();
  },
  didRunRowShortcut = function didRunRowShortcut(
    context: Readonly<KeyDownContext>,
    note: DomainTypes.Note,
  ): boolean {
    switch (context.event.key) {
      case "e": {
        preventRowShortcut(context.event, () => {
          context.options.openEditor(note.id);
        });
        return true;
      }
      case "d": {
        preventRowShortcut(context.event, () => {
          context.options.deleteNote(note.id);
        });
        return true;
      }
      case "c": {
        preventRowShortcut(context.event, () => {
          context.options.copyNote(note);
        });
        return true;
      }
      default: {
        return false;
      }
    }
  },
  didOpenSlideshowFromCheckbox = function didOpenSlideshowFromCheckbox(
    context: Readonly<KeyDownContext>,
    element: HTMLElement,
    note: DomainTypes.Note,
  ): boolean {
    if (
      !context.isTableCheckboxFocused ||
      !element.contains(document.activeElement) ||
      context.event.key !== "Enter"
    ) {
      return false;
    }
    context.event.preventDefault();
    context.options.openSlideshow(note.id);
    return true;
  },
  didHandleRowFocusedKey = function didHandleRowFocusedKey(
    context: Readonly<KeyDownContext>,
  ): boolean {
    const state = focusedStateFor(context.options),
      focusedNote = context.options
        .orderedNotes()
        .find((note) => note.id === state.focusedId);
    if (
      state.element === undefined ||
      !isFocusedRowElement(state.element, context.isTableCheckboxFocused) ||
      focusedNote === undefined
    ) {
      return false;
    }
    if (didOpenSlideshowFromCheckbox(context, state.element, focusedNote)) {
      return true;
    }
    return didRunRowShortcut(context, focusedNote);
  },
  shouldSkipShortcuts = function shouldSkipShortcuts(
    options: Readonly<TableShortcutsOptions>,
  ): boolean {
    return options.showShortcutsHelp() || options.confirmOpenRef.current;
  },
  resetEscapeResume = function resetEscapeResume(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): void {
    if (!isVerticalStepKey(event.key)) {
      Reflect.set(options.escapeResumeNoteIdRef, "current", undefined);
    }
  },
  createKeyContext = function createKeyContext(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): KeyDownContext {
    const { target } = event,
      isTableCheckboxFocused =
        target instanceof HTMLInputElement &&
        target.type === "checkbox" &&
        target.closest("table") !== null;
    return {
      event,
      isEditable: !isTableCheckboxFocused && isEditableElement(target),
      isPointingToEnd: ["ArrowRight", "L", "l"].includes(event.key),
      isPointingToStart: ["ArrowLeft", "H", "h"].includes(event.key),
      isTableCheckboxFocused,
      isTableKeysActive:
        !options.slideshowActive() && !options.editorOverlayOpen(),
      options,
      target,
    };
  },
  processKeyDown = function processKeyDown(
    context: Readonly<KeyDownContext>,
  ): void {
    const isHandled =
      didHandleEarlyShortcut(context) ||
      didHandleModifierKey(context) ||
      didHandleHelpOrFilterKey(context) ||
      didHandleRenameEscapeKey(context) ||
      didHandleSelectionEscapeKey(context) ||
      didHandleRowEscapeKey(context) ||
      didHandleTabTrapKey(context) ||
      didHandleHeaderEscapeKey(context) ||
      didHandleNonEditableKeys(context) ||
      didHandleCollectionShortcuts(context) ||
      didHandleChromeEscapeKey(context) ||
      didHandleCreateNoteKey(context) ||
      didHandleRowActionsKey(context) ||
      didHandleRowFocusedKey(context);
    if (isHandled) {
      return;
    }
  },
  handleKeyDown = function handleKeyDown(
    event: LockedDOMKeyboardEvent,
    options: Readonly<TableShortcutsOptions>,
  ): void {
    if (shouldSkipShortcuts(options)) {
      return;
    }
    resetEscapeResume(event, options);
    processKeyDown(createKeyContext(event, options));
  },
  useTableShortcuts = function useTableShortcuts(
    options: Readonly<TableShortcutsOptions>,
  ): void {
    const listener = function listener(event: KeyboardEvent): void {
      handleKeyDown(event, options);
    };
    onSettled((): (() => void) => {
      addEventListener("keydown", listener);
      return (): void => {
        removeEventListener("keydown", listener);
      };
    });
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { TableShortcutsOptions };
export default useTableShortcuts;
