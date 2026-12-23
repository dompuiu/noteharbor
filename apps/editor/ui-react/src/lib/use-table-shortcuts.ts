import { useEffect, useEffectEvent } from "react";
import type TableShortcutTypes from "./table-shortcut-types";
import tableShortcutActionsModule from "./table-shortcut-actions";
import tableShortcutColumnHandlersModule from "./table-shortcut-column-handlers";
import tableShortcutNavigationModule from "./table-shortcut-navigation";
import tableShortcutRowHandlersModule from "./table-shortcut-row-handlers";
import tableShortcutSelectionHandlersModule from "./table-shortcut-selection-handlers";

type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];

// The window-level shortcut handler for the Table screen. It owns no state: the
// Screen passes the current view, refs and handlers, and the module decides
// Which key belongs to which surface. Each group of keys lives in a sibling
// Module so the rules stay readable.
const { dispatchGlobalTableKey, doesHandleShortcutHelpKey } =
    tableShortcutActionsModule,
  { createColumnKeyHandlers } = tableShortcutColumnHandlersModule,
  { doesOverlayOwnReorderKeys } = tableShortcutNavigationModule,
  { createRowKeyHandlers } = tableShortcutRowHandlersModule,
  { createSelectionKeyHandlers } = tableShortcutSelectionHandlersModule,
  useTableShortcuts = function useTableShortcuts(
    options: UseTableShortcutsOptions,
  ): void {
    const {
        confirmOpenRef,
        editorOverlayOpen,
        findHandleShortcut,
        focusFilterBar,
        setShowShortcutsHelp,
        showShortcutsHelp,
        slideshowRouteActive,
      } = options,
      columnKeyHandlers = createColumnKeyHandlers(options),
      rowKeyHandlers = createRowKeyHandlers(options),
      selectionKeyHandlers = createSelectionKeyHandlers(options),
      runGlobalKeyDown = useEffectEvent((event: LockedDOMKeyboardEvent) => {
        type ColumnDirection = TableShortcutTypes["columnDirection"];
        type KeyContext = TableShortcutTypes["keyContext"];

        const {
            buildKeyContext,
            columnDirection,
            doesHandleAnchorEscape,
            doesHandleColumnJump,
            doesHandlePlainColumnPan,
            doesHandleRenameEscape,
            doesHandleReorderShortcut,
            resetEscapeResume,
          } = columnKeyHandlers,
          {
            doesHandleHeaderEscape,
            doesHandleRowEscape,
            doesHandleRowNavigation,
            doesHandleSelectionEscape,
            doesHandleTabToBulkBar,
          } = selectionKeyHandlers,
          { handleRowKeys } = rowKeyHandlers,
          // Find, the sidebar, the reorder keys and a modifier answer before the
          // Single-key handling below; a modifier press belongs to the browser.
          doesHandleOwnedKeys = function doesHandleOwnedKeys(
            context: KeyContext,
            direction: ColumnDirection,
          ): boolean {
            const { event, tableKeysActive } = context;

            // Find owns its shortcuts from anywhere on the screen, including the
            // Sidebar and the filter field. Menus, dialogs and the editor still win.
            if (
              tableKeysActive &&
              !doesOverlayOwnReorderKeys(event.target ?? undefined) &&
              findHandleShortcut(event)
            ) {
              return true;
            }

            // The sidebar owns its keys while it holds focus. Bail before any of the
            // Table's single-key handling so the rail's cursor and navigation win.
            if (
              event.target instanceof Element &&
              event.target.closest("#app-sidebar")
            ) {
              return true;
            }

            if (
              doesHandleReorderShortcut(context) ||
              doesHandleColumnJump(context, direction)
            ) {
              return true;
            }

            return event.metaKey || event.ctrlKey || event.altKey;
          },
          // The two single-key page actions: the help sheet and the filter bar.
          doesHandlePageKeys = function doesHandlePageKeys(
            context: KeyContext,
          ): boolean {
            // The slideshow and the editor own their keys while they are open.
            if (
              doesHandleShortcutHelpKey(context, setShowShortcutsHelp) ||
              slideshowRouteActive ||
              editorOverlayOpen
            ) {
              return true;
            }

            if (context.event.key === "/" && !context.editable) {
              context.event.preventDefault();
              focusFilterBar();
              return true;
            }

            return false;
          },
          // Escape and Tab first: they move focus out of a field, a checkbox or a
          // Selected row before a single-key shortcut can claim the press.
          doesHandleFocusEscapes = function doesHandleFocusEscapes(
            context: KeyContext,
          ): boolean {
            return (
              doesHandleRenameEscape(context.event) ||
              doesHandleSelectionEscape(context.event) ||
              doesHandleRowEscape(context.event) ||
              doesHandleTabToBulkBar(context) ||
              doesHandleHeaderEscape(context)
            );
          },
          // Cursor movement, the column pan and the anchor's Escape. A text field
          // Keeps its own keys: caret movement, dropdowns and native editing must win
          // Over the table's single-key shortcuts.
          doesHandleTableNavigation = function doesHandleTableNavigation(
            context: KeyContext,
            direction: ColumnDirection,
          ): boolean {
            if (context.editable) {
              return true;
            }

            const { event } = context;

            if (
              doesHandleRowNavigation(event) ||
              doesHandlePlainColumnPan(event, direction)
            ) {
              return true;
            }

            return doesHandleAnchorEscape(event);
          },
          handleGlobalKeyDown = function handleGlobalKeyDown(
            event: LockedDOMKeyboardEvent,
          ): void {
            if (showShortcutsHelp || confirmOpenRef.current) {
              return;
            }

            resetEscapeResume(event);
            dispatchGlobalTableKey({
              buildKeyContext,
              columnDirection,
              doesHandleFocusEscapes,
              doesHandleOwnedKeys,
              doesHandlePageKeys,
              doesHandleTableNavigation,
              event,
              handleRowKeys,
            });
          };

        handleGlobalKeyDown(event);
      });

    useEffect(() => {
      addEventListener("keydown", runGlobalKeyDown);
      return (): void => {
        removeEventListener("keydown", runGlobalKeyDown);
      };
    }, []);
  };

export default useTableShortcuts;
