// Table column pan, reorder, rename and key-context handlers for the window
// Keydown listener.
import type TableShortcutTypes from "./table-shortcut-types";
import editableElementModule from "./editable-element";
import tableColumnPanModule from "./table-column-pan";
import tableShortcutActionsModule from "./table-shortcut-actions";
import tableShortcutNavigationModule from "./table-shortcut-navigation";

type ColumnDirection = TableShortcutTypes["columnDirection"];
type ColumnKeyHandlers = TableShortcutTypes["columnKeyHandlers"];
type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];
type KeyContext = TableShortcutTypes["keyContext"];

interface ChromeEscapeFlags {
  readonly isOnAnchor: boolean;
  readonly isPageBackgroundFocused: boolean;
}

const { isEditableElement, MODAL_SURFACE_SELECTOR } = editableElementModule,
  { COLUMN_SCROLL_STEP } = tableColumnPanModule,
  { reorderShortcutDirection } = tableShortcutActionsModule,
  { isPageBackgroundTarget, isScreenChromeTarget } =
    tableShortcutNavigationModule,
  columnDirection = function columnDirection(
    event: LockedDOMKeyboardEvent,
  ): ColumnDirection {
    // Cmd/Ctrl/Shift + Left/Right (or h/l) jumps to the first/last column,
    // Like the Viewer. The uppercase spellings cover a held Shift and Caps
    // Lock.
    return {
      pointsToEnd: ["ArrowRight", "L", "l"].includes(event.key),
      pointsToStart: ["ArrowLeft", "H", "h"].includes(event.key),
    };
  },
  // A keyboard burst may queue behind its own save; a drag save keeps
  // The table closed to reordering until it lands.
  doesReorderShortcut = function doesReorderShortcut(
    options: UseTableShortcutsOptions,
    context: KeyContext,
  ): boolean {
    const { event } = context,
      reorderDirection = reorderShortcutDirection({ context, event });

    if (reorderDirection === undefined) {
      return false;
    }
    event.preventDefault();
    if (!options.reorderRail) {
      options.announceReorderBlock(options.reorderHint);
      return true;
    }
    if (options.canReorder || options.reorderSaveInFlightRef.current) {
      options.handleKeyboardReorder(reorderDirection);
    }
    return true;
  },
  doesColumnJump = function doesColumnJump(
    options: UseTableShortcutsOptions,
    context: KeyContext,
    direction: ColumnDirection,
  ): boolean {
    const { editable, event, tableKeysActive } = context;

    if (
      !tableKeysActive ||
      !(event.metaKey || event.ctrlKey || event.shiftKey) ||
      event.altKey ||
      editable ||
      (!direction.pointsToEnd && !direction.pointsToStart) ||
      !options.panColumnsToEdge(direction.pointsToEnd)
    ) {
      return false;
    }
    event.preventDefault();
    return true;
  },
  // Esc closes an inline rename even after focus moved out of its field.
  // The field itself handles the press while focused, before this runs.
  // Mid-save, the request wins: the name is already on its way.
  doesRenameEscape = function doesRenameEscape(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (event.key !== "Escape" || !options.renamingCollection) {
      return false;
    }
    if (!options.savingCollectionRename) {
      event.preventDefault();
      options.cancelCollectionRename();
    }
    return true;
  },
  doesPlainColumnPan = function doesPlainColumnPan(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    direction: ColumnDirection,
  ): boolean {
    if (!direction.pointsToStart && !direction.pointsToEnd) {
      return false;
    }
    let delta = COLUMN_SCROLL_STEP;
    if (direction.pointsToStart) {
      delta = -COLUMN_SCROLL_STEP;
    }
    if (options.panColumnsBy(delta)) {
      event.preventDefault();
    }
    return true;
  },
  isAnchorEscapeTarget = function isAnchorEscapeTarget(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isOnAnchor: boolean,
  ): boolean {
    return (
      event.key === "Escape" &&
      (isOnAnchor ||
        isScreenChromeTarget(
          event.target ?? undefined,
          options.tableScreenRef,
          options.tableShellRef,
        ))
    );
  },
  shouldBlurChromeEscape = function shouldBlurChromeEscape(
    options: UseTableShortcutsOptions,
    target: LockedEventTarget | null,
    flags: Readonly<ChromeEscapeFlags>,
  ): target is LockedHTMLElement {
    return (
      !flags.isOnAnchor &&
      !options.isCollectionEditing &&
      target instanceof HTMLElement &&
      target === document.activeElement &&
      !flags.isPageBackgroundFocused &&
      target.closest(MODAL_SURFACE_SELECTOR) === null
    );
  },
  blurChromeTarget = function blurChromeTarget(
    options: UseTableShortcutsOptions,
    target: LockedHTMLElement,
  ): void {
    target.blur();
    options.clearRowCursor();
  },
  doesBlurChromeEscape = function doesBlurChromeEscape(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    flags: Readonly<ChromeEscapeFlags>,
  ): boolean {
    const { target } = event;
    if (!shouldBlurChromeEscape(options, target, flags)) {
      return flags.isOnAnchor;
    }
    event.preventDefault();
    blurChromeTarget(options, target);
    return true;
  },
  doesAnchorEscapeAfterFilters = function doesAnchorEscapeAfterFilters(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    flags: Readonly<ChromeEscapeFlags>,
  ): boolean {
    const { target } = event;
    if (options.hasActiveFilters) {
      event.preventDefault();
      options.setConditions([]);
      if (flags.isPageBackgroundFocused) {
        options.focusTableAnchor();
      } else if (shouldBlurChromeEscape(options, target, flags)) {
        blurChromeTarget(options, target);
      }
      return true;
    }
    return doesBlurChromeEscape(options, event, flags);
  },
  // Deselected-row state: one more Escape clears the filters, if any are set.
  // Focus stays where the press came from, except on the page background, where
  // It lands on the anchor.
  doesAnchorEscape = function doesAnchorEscape(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    const { target } = event,
      flags: ChromeEscapeFlags = {
        isOnAnchor: target === options.tableFocusAnchorRef.current,
        isPageBackgroundFocused: isPageBackgroundTarget(target ?? undefined),
      };
    if (!isAnchorEscapeTarget(options, event, flags.isOnAnchor)) {
      return false;
    }
    return doesAnchorEscapeAfterFilters(options, event, flags);
  },
  // Only an arrow press may consume the post-Escape resume intent; anything
  // Else means the user moved on.
  resetResume = function resetResume(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
  ): void {
    if (!["ArrowDown", "ArrowUp", "j", "k"].includes(event.key)) {
      Reflect.set(options.escapeResumeNoteIdRef, "current", undefined);
    }
  },
  keyContextFor = function keyContextFor(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
  ): KeyContext {
    const tableCheckboxFocused =
      event.target instanceof HTMLInputElement &&
      event.target.type === "checkbox" &&
      Boolean(event.target.closest("table"));

    return {
      editable: !tableCheckboxFocused && isEditableElement(event.target),
      event,
      tableCheckboxFocused,
      tableKeysActive:
        !options.slideshowRouteActive && !options.editorOverlayOpen,
    };
  },
  createColumnKeyHandlers = function createColumnKeyHandlers(
    options: UseTableShortcutsOptions,
  ): ColumnKeyHandlers {
    return {
      buildKeyContext: keyContextFor.bind(undefined, options),
      columnDirection,
      doesHandleAnchorEscape: doesAnchorEscape.bind(undefined, options),
      doesHandleColumnJump: doesColumnJump.bind(undefined, options),
      doesHandlePlainColumnPan: doesPlainColumnPan.bind(undefined, options),
      doesHandleRenameEscape: doesRenameEscape.bind(undefined, options),
      doesHandleReorderShortcut: doesReorderShortcut.bind(undefined, options),
      resetEscapeResume: resetResume.bind(undefined, options),
    };
  },
  tableShortcutColumnHandlersModule = {
    createColumnKeyHandlers,
  };

export default tableShortcutColumnHandlersModule;
