/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- All notes key handling stays in one dispatcher for one window listener and one key order. */
import { type Accessor, onSettled } from "solid-js";
import type TableViewTypes from "../types/table-view";
import resolveListboxMove from "./listbox-move";

interface FilterBarFocus {
  readonly focus: () => void;
}

interface AllNotesKeyboardOptions {
  readonly columnPan: TableViewTypes.ColumnPan;
  readonly cursor: TableViewTypes.TableCursor;
  readonly filterBarRef: LockedReferenceObject<FilterBarFocus | null>;
  readonly find: TableViewTypes.TableFindController;
  readonly hasActiveFilters: Accessor<boolean>;
  readonly onClearFilters: () => void;
  readonly showShortcutsHelp: Accessor<boolean>;
  readonly slideshowActive: Accessor<boolean>;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

interface AllNotesKeyboardDispatchOptions extends AllNotesKeyboardOptions {
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
}

const COLUMN_SCROLL_STEP = 200,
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
  handleEscape = function handleEscape(
    event: LockedDOMKeyboardEvent,
    options: Readonly<AllNotesKeyboardDispatchOptions>,
  ): void {
    if (options.cursor.activeNoteId() !== undefined) {
      event.preventDefault();
      options.cursor.clearRowCursor();
      options.tableFocusAnchorRef.current?.focus({ preventScroll: true });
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
      options.showShortcutsHelp() ||
      doesOverlayOwnKeys(event.target) ||
      options.find.handleShortcut(event) ||
      isSidebarTarget(event.target)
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
    if (isEditable || didHandleSpecialKey(event, options)) {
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
