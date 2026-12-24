import type TableShortcutTypes from "./table-shortcut-types";
import tableShortcutActionsModule from "./table-shortcut-actions";
import tableShortcutColumnHandlersModule from "./table-shortcut-column-handlers";
import tableShortcutNavigationModule from "./table-shortcut-navigation";
import tableShortcutRowHandlersModule from "./table-shortcut-row-handlers";
import tableShortcutSelectionHandlersModule from "./table-shortcut-selection-handlers";

type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];
type ColumnDirection = TableShortcutTypes["columnDirection"];
type KeyContext = TableShortcutTypes["keyContext"];

interface ShortcutScope {
  readonly columnKeyHandlers: TableShortcutTypes["columnKeyHandlers"];
  readonly options: UseTableShortcutsOptions;
  readonly rowKeyHandlers: TableShortcutTypes["rowKeyHandlers"];
  readonly selectionKeyHandlers: TableShortcutTypes["selectionKeyHandlers"];
}

const { dispatchGlobalTableKey, doesHandleShortcutHelpKey } =
    tableShortcutActionsModule,
  { createColumnKeyHandlers } = tableShortcutColumnHandlersModule,
  { doesOverlayOwnReorderKeys } = tableShortcutNavigationModule,
  { createRowKeyHandlers } = tableShortcutRowHandlersModule,
  { createSelectionKeyHandlers } = tableShortcutSelectionHandlersModule,
  createShortcutScope = function createShortcutScope(
    options: UseTableShortcutsOptions,
  ): ShortcutScope {
    return {
      columnKeyHandlers: createColumnKeyHandlers(options),
      options,
      rowKeyHandlers: createRowKeyHandlers(options),
      selectionKeyHandlers: createSelectionKeyHandlers(options),
    };
  },
  isFindShortcutOwned = function isFindShortcutOwned(
    context: KeyContext,
    scope: ShortcutScope,
  ): boolean {
    // Find owns its shortcuts from anywhere on the screen, including the
    // Sidebar and the filter field. Menus, dialogs and the editor still win.
    return (
      context.tableKeysActive &&
      !doesOverlayOwnReorderKeys(context.event.target ?? undefined) &&
      scope.options.findHandleShortcut(context.event)
    );
  },
  isSidebarFocused = function isSidebarFocused(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      event.target instanceof Element &&
      event.target.closest("#app-sidebar") !== null
    );
  },
  isColumnShortcutOwned = function isColumnShortcutOwned(
    context: KeyContext,
    direction: ColumnDirection,
    scope: ShortcutScope,
  ): boolean {
    return (
      scope.columnKeyHandlers.doesHandleReorderShortcut(context) ||
      scope.columnKeyHandlers.doesHandleColumnJump(context, direction)
    );
  },
  doesHandleOwnedKeys = function doesHandleOwnedKeys(
    context: KeyContext,
    direction: ColumnDirection,
    scope: ShortcutScope,
  ): boolean {
    if (
      isFindShortcutOwned(context, scope) ||
      isSidebarFocused(context.event) ||
      isColumnShortcutOwned(context, direction, scope)
    ) {
      return true;
    }
    return (
      context.event.metaKey || context.event.ctrlKey || context.event.altKey
    );
  },
  doesHandlePageKeys = function doesHandlePageKeys(
    context: KeyContext,
    scope: ShortcutScope,
  ): boolean {
    // The slideshow and the editor own their keys while they are open.
    if (
      doesHandleShortcutHelpKey(context, scope.options.setShowShortcutsHelp) ||
      scope.options.slideshowRouteActive ||
      scope.options.editorOverlayOpen
    ) {
      return true;
    }
    if (context.event.key === "/" && !context.editable) {
      context.event.preventDefault();
      scope.options.focusFilterBar();
      return true;
    }
    return false;
  },
  doesHandleFocusEscapes = function doesHandleFocusEscapes(
    context: KeyContext,
    scope: ShortcutScope,
  ): boolean {
    // Escape and Tab first: they move focus out of a field, a checkbox or a
    // Selected row before a single-key shortcut can claim the press.
    return (
      scope.columnKeyHandlers.doesHandleRenameEscape(context.event) ||
      scope.selectionKeyHandlers.doesHandleSelectionEscape(context.event) ||
      scope.selectionKeyHandlers.doesHandleRowEscape(context.event) ||
      scope.selectionKeyHandlers.doesHandleTabToBulkBar(context) ||
      scope.selectionKeyHandlers.doesHandleHeaderEscape(context)
    );
  },
  doesHandleTableNavigation = function doesHandleTableNavigation(
    context: KeyContext,
    direction: ColumnDirection,
    scope: ShortcutScope,
  ): boolean {
    // A text field keeps its own keys: caret movement, dropdowns and native
    // Editing must win over the table's single-key shortcuts.
    if (
      context.editable ||
      scope.selectionKeyHandlers.doesHandleRowNavigation(context.event) ||
      scope.columnKeyHandlers.doesHandlePlainColumnPan(context.event, direction)
    ) {
      return true;
    }
    return scope.columnKeyHandlers.doesHandleAnchorEscape(context.event);
  },
  createGlobalKeyCallbacks = function createGlobalKeyCallbacks(
    scope: ShortcutScope,
  ): Pick<
    TableShortcutTypes["dispatchGlobalTableKeyOptions"],
    | "doesHandleFocusEscapes"
    | "doesHandleOwnedKeys"
    | "doesHandlePageKeys"
    | "doesHandleTableNavigation"
  > {
    return {
      doesHandleFocusEscapes: (context): boolean =>
        doesHandleFocusEscapes(context, scope),
      doesHandleOwnedKeys: (context, direction): boolean =>
        doesHandleOwnedKeys(context, direction, scope),
      doesHandlePageKeys: (context): boolean =>
        doesHandlePageKeys(context, scope),
      doesHandleTableNavigation: (context, direction): boolean =>
        doesHandleTableNavigation(context, direction, scope),
    };
  },
  handleGlobalKeyDown = function handleGlobalKeyDown(
    scope: ShortcutScope,
    event: LockedDOMKeyboardEvent,
  ): void {
    if (
      scope.options.showShortcutsHelp ||
      scope.options.confirmOpenRef.current
    ) {
      return;
    }
    scope.columnKeyHandlers.resetEscapeResume(event);
    dispatchGlobalTableKey({
      buildKeyContext: scope.columnKeyHandlers.buildKeyContext,
      columnDirection: scope.columnKeyHandlers.columnDirection,
      ...createGlobalKeyCallbacks(scope),
      event,
      handleRowKeys: scope.rowKeyHandlers.handleRowKeys,
    });
  },
  tableShortcutsHelpersModule = {
    createShortcutScope,
    handleGlobalKeyDown,
  };

export default tableShortcutsHelpersModule;
