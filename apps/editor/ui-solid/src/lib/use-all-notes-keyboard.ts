/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- All notes key handling stays in one dispatcher for one window listener and one key order. */
import { type Accessor, onSettled } from "solid-js";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import resolveListboxMove from "./listbox-move";

interface FilterBarFocus {
  readonly focus: () => void;
}

interface AllNotesKeyboardOptions {
  readonly allowCreateNote: Accessor<boolean>;
  readonly columnPan: TableViewTypes.ColumnPan;
  readonly copyNote: (note: DomainTypes.Note) => void;
  readonly cursor: TableViewTypes.TableCursor;
  readonly deleteNote: (noteId: number) => void;
  readonly editNote: (noteId: number) => void;
  readonly editorOverlayOpen: Accessor<boolean>;
  readonly filterBarRef: LockedReferenceObject<FilterBarFocus | null>;
  readonly find: TableViewTypes.TableFindController;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly hasActiveFilters: Accessor<boolean>;
  readonly onClearFilters: () => void;
  readonly openCreateNote: () => void;
  readonly orderedNotes: Accessor<readonly DomainTypes.Note[]>;
  readonly rowActionsMenuMapRef: LockedReferenceObject<
    Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
  >;
  readonly showShortcutsHelp: Accessor<boolean>;
  readonly slideshowActive: Accessor<boolean>;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

interface AllNotesKeyboardDispatchOptions extends AllNotesKeyboardOptions {
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
}

interface FocusedRowState {
  readonly element: HTMLElement | undefined;
  readonly focusedId: number | undefined;
  readonly isFocusWithin: boolean;
}

const COLUMN_SCROLL_STEP = 200,
  MODAL_SELECTOR =
    "[role='dialog'], [role='alertdialog'], .edit-note-overlay, .slideshow-screen--overlay, .select-dropdown, .scrape-conflict-overlay",
  isEditableElement = function isEditableElement(target: unknown): boolean {
    return (
      target instanceof HTMLElement &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    );
  },
  isSidebarTarget = function isSidebarTarget(target: unknown): boolean {
    return target instanceof Element && target.closest("#app-sidebar") !== null;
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
  isFocusedChromeControl = function isFocusedChromeControl(
    target: LockedEventTarget | null,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): target is HTMLElement {
    if (
      !(target instanceof HTMLElement) ||
      target === document.body ||
      target === document.documentElement ||
      target !== document.activeElement ||
      target === options.tableFocusAnchorRef.current ||
      target.closest("tr.table-row-link") !== null ||
      target.closest(MODAL_SELECTOR) !== null ||
      doesOverlayOwnKeys(target)
    ) {
      return false;
    }
    return (
      target.closest(".table-rail") !== null ||
      target.closest(".table-shell") === null
    );
  },
  hasModifierState = function hasModifierState(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      event.getModifierState("Shift") ||
      event.getModifierState("Meta") ||
      event.getModifierState("Control") ||
      event.getModifierState("Alt")
    );
  },
  hasCommandModifier = function hasCommandModifier(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return event.metaKey || event.ctrlKey || event.altKey;
  },
  panDelta = function panDelta(isForward: boolean): number {
    if (isForward) {
      return COLUMN_SCROLL_STEP;
    }
    return -COLUMN_SCROLL_STEP;
  },
  focusEdge = function focusEdge(
    cursor: TableViewTypes.TableCursor,
    edge: "end" | "start",
  ): void {
    if (edge === "start") {
      cursor.focusFirstRow();
      return;
    }
    cursor.focusLastRow();
  },
  applyListboxMove = function applyListboxMove(
    move: NonNullable<ReturnType<typeof resolveListboxMove>>,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    if (move.type === "step") {
      options.cursor.moveRowFocus(move.delta, {
        onBeforeFirst: () => {
          options.filterBarRef.current?.focus();
        },
      });
      return;
    }
    if (move.type === "page") {
      options.cursor.pageRows(move.delta);
      return;
    }
    focusEdge(options.cursor, move.edge);
  },
  handlePanKey = function handlePanKey(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    if (hasModifierState(event)) {
      return;
    }
    const isForward = event.key === "ArrowRight" || event.key === "l",
      isBackward = event.key === "ArrowLeft" || event.key === "h";
    if (!isForward && !isBackward) {
      return;
    }
    if (options.columnPan.panColumnsBy(panDelta(isForward))) {
      event.preventDefault();
    }
  },
  doesHandleChromeEscape = function doesHandleChromeEscape(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): boolean {
    const { target } = event;
    if (!isFocusedChromeControl(target, options)) {
      return false;
    }
    event.preventDefault();
    target.blur();
    options.cursor.clearRowCursor();
    if (options.hasActiveFilters()) {
      options.onClearFilters();
    }
    return true;
  },
  clearNotesRowCursorFocus = function clearNotesRowCursorFocus(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    event.preventDefault();
    options.cursor.clearRowCursor();
    options.tableFocusAnchorRef.current?.focus({ preventScroll: true });
  },
  handleEscape = function handleEscape(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    if (doesHandleChromeEscape(event, options)) {
      return;
    }
    if (options.cursor.activeNoteId() !== undefined) {
      clearNotesRowCursorFocus(event, options);
      return;
    }
    if (!options.hasActiveFilters()) {
      return;
    }
    event.preventDefault();
    options.onClearFilters();
  },
  shouldIgnoreEvent = function shouldIgnoreEvent(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): boolean {
    return (
      options.slideshowActive() ||
      options.editorOverlayOpen() ||
      options.showShortcutsHelp() ||
      doesOverlayOwnKeys(event.target) ||
      options.find.handleShortcut(event) ||
      isSidebarTarget(event.target)
    );
  },
  rowElementFor = function rowElementFor(
    options: Readonly<AllNotesKeyboardDispatchOptions>,
    focusedId: number | undefined,
  ): HTMLElement | undefined {
    if (focusedId === undefined) {
      return undefined;
    }
    const element = options.cursor.rowElementMapRef.current.get(focusedId);
    if (element instanceof HTMLElement) {
      return element;
    }
    return undefined;
  },
  focusedRowStateFor = function focusedRowStateFor(
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): FocusedRowState {
    const focusedId = options.focusedRowIdRef.current,
      element = rowElementFor(options, focusedId);
    return {
      element,
      focusedId,
      isFocusWithin: element?.contains(document.activeElement) === true,
    };
  },
  didHandleCreateNoteKey = function didHandleCreateNoteKey(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): boolean {
    if (event.key !== "a") {
      return false;
    }
    if (!options.allowCreateNote()) {
      return true;
    }
    event.preventDefault();
    options.openCreateNote();
    return true;
  },
  openFocusedRowActionsMenu = function openFocusedRowActionsMenu(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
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
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): boolean {
    if (event.key !== "o") {
      return false;
    }
    const { focusedId, isFocusWithin } = focusedRowStateFor(options);
    if (!isFocusWithin || focusedId === undefined) {
      return false;
    }
    openFocusedRowActionsMenu(event, options, focusedId);
    return true;
  },
  didConsumeRowShortcut = function didConsumeRowShortcut(
    event: LockedDOMKeyboardEvent,
    action: () => void,
  ): boolean {
    event.preventDefault();
    action();
    return true;
  },
  didRunRowLetterShortcut = function didRunRowLetterShortcut(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
    note: DomainTypes.Note,
  ): boolean {
    if (event.key === "e") {
      return didConsumeRowShortcut(event, () => {
        options.editNote(note.id);
      });
    }
    if (event.key === "d") {
      return didConsumeRowShortcut(event, () => {
        options.deleteNote(note.id);
      });
    }
    if (event.key === "c") {
      return didConsumeRowShortcut(event, () => {
        options.copyNote(note);
      });
    }
    return false;
  },
  didHandleRowFocusedKey = function didHandleRowFocusedKey(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): boolean {
    const { element, focusedId } = focusedRowStateFor(options),
      note = options.orderedNotes().find((entry) => entry.id === focusedId);
    if (
      element === undefined ||
      document.activeElement !== element ||
      focusedId === undefined ||
      note === undefined
    ) {
      return false;
    }
    return didRunRowLetterShortcut(event, options, note);
  },
  didHandleShortcutKey = function didHandleShortcutKey(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): boolean {
    return (
      didHandleCreateNoteKey(event, options) ||
      didHandleRowActionsKey(event, options) ||
      didHandleRowFocusedKey(event, options)
    );
  },
  didHandleSpecialKey = function didHandleSpecialKey(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): boolean {
    if (event.key === "?") {
      event.preventDefault();
      options.setShowShortcutsHelp(true);
      return true;
    }
    if (event.key === "/") {
      event.preventDefault();
      options.filterBarRef.current?.focus();
      return true;
    }
    return false;
  },
  handleNavigationKey = function handleNavigationKey(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    const move = resolveListboxMove(event, { page: true, shiftSteps: false });
    if (move) {
      event.preventDefault();
      applyListboxMove(move, options);
      return;
    }
    handlePanKey(event, options);
  },
  handleKey = function handleKey(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    if (event.defaultPrevented) {
      return;
    }
    const isEditable = isEditableElement(event.target);
    if (event.key === "Escape") {
      if (!isEditable) {
        handleEscape(event, options);
      }
      return;
    }
    if (
      isEditable ||
      didHandleSpecialKey(event, options) ||
      didHandleShortcutKey(event, options)
    ) {
      return;
    }
    handleNavigationKey(event, options);
  },
  useAllNotesKeyboard = function useAllNotesKeyboard(
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    const handle = function handle(event: LockedDOMKeyboardEvent): void {
        if (shouldIgnoreEvent(event, options) || hasCommandModifier(event)) {
          return;
        }
        handleKey(event, options);
      },
      listener = function listener(event: KeyboardEvent): void {
        handle(event);
      };
    onSettled((): (() => void) => {
      addEventListener("keydown", listener);
      return (): void => {
        removeEventListener("keydown", listener);
      };
    });
  };

export default useAllNotesKeyboard;
