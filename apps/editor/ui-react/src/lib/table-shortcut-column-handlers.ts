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

const { isEditableElement } = editableElementModule,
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
  createColumnKeyHandlers = function createColumnKeyHandlers(
    options: UseTableShortcutsOptions,
  ): ColumnKeyHandlers {
    type KeyContext = TableShortcutTypes["keyContext"];

    const {
        announceReorderBlock,
        canReorder,
        cancelCollectionRename,
        editorOverlayOpen,
        escapeResumeNoteIdRef,
        focusTableAnchor,
        handleKeyboardReorder,
        hasActiveFilters,
        panColumnsBy,
        panColumnsToEdge,
        renamingCollection,
        reorderHint,
        reorderRail,
        reorderSaveInFlightRef,
        savingCollectionRename,
        setConditions,
        slideshowRouteActive,
        tableFocusAnchorRef,
        tableScreenRef,
        tableShellRef,
      } = options,
      doesHandleReorderShortcut = function doesHandleReorderShortcut(
        context: KeyContext,
      ): boolean {
        const { event } = context,
          reorderDirection = reorderShortcutDirection({ context, event });

        if (reorderDirection === undefined) {
          return false;
        }

        event.preventDefault();

        if (!reorderRail) {
          announceReorderBlock(reorderHint);
          return true;
        }

        if (canReorder || reorderSaveInFlightRef.current) {
          // A keyboard burst may queue behind its own save; a drag save keeps
          // The table closed to reordering until it lands.
          handleKeyboardReorder(reorderDirection);
        }

        return true;
      },
      doesHandleColumnJump = function doesHandleColumnJump(
        context: KeyContext,
        direction: {
          readonly pointsToEnd: boolean;
          readonly pointsToStart: boolean;
        },
      ): boolean {
        const { editable, event, tableKeysActive } = context;

        if (
          !tableKeysActive ||
          !(event.metaKey || event.ctrlKey || event.shiftKey) ||
          event.altKey ||
          editable ||
          (!direction.pointsToEnd && !direction.pointsToStart) ||
          !panColumnsToEdge(direction.pointsToEnd)
        ) {
          return false;
        }

        event.preventDefault();
        return true;
      },
      doesHandleRenameEscape = function doesHandleRenameEscape(
        event: LockedDOMKeyboardEvent,
      ): boolean {
        // Esc closes an inline rename even after focus moved out of its field.
        // The field itself handles the press while focused, before this runs.
        // Mid-save, the request wins: the name is already on its way.
        if (event.key !== "Escape" || !renamingCollection) {
          return false;
        }

        if (!savingCollectionRename) {
          event.preventDefault();
          cancelCollectionRename();
        }

        return true;
      },
      doesHandlePlainColumnPan = function doesHandlePlainColumnPan(
        event: LockedDOMKeyboardEvent,
        direction: {
          readonly pointsToEnd: boolean;
          readonly pointsToStart: boolean;
        },
      ): boolean {
        if (!direction.pointsToStart && !direction.pointsToEnd) {
          return false;
        }

        let delta = COLUMN_SCROLL_STEP;
        if (direction.pointsToStart) {
          delta = -COLUMN_SCROLL_STEP;
        }

        if (panColumnsBy(delta)) {
          event.preventDefault();
        }
        return true;
      },
      doesHandleAnchorEscape = function doesHandleAnchorEscape(
        event: LockedDOMKeyboardEvent,
      ): boolean {
        const isOnAnchor = event.target === tableFocusAnchorRef.current,
          isPageBackgroundFocused = isPageBackgroundTarget(
            event.target ?? undefined,
          );

        if (
          event.key !== "Escape" ||
          !(
            isOnAnchor ||
            isScreenChromeTarget(
              event.target ?? undefined,
              tableScreenRef,
              tableShellRef,
            )
          )
        ) {
          return false;
        }

        // Deselected-row state (see above): one more Escape clears the filters,
        // If any are set. Focus stays where the press came from, except on the
        // Page background, where it lands on the anchor.
        if (hasActiveFilters) {
          event.preventDefault();
          setConditions([]);

          if (isPageBackgroundFocused) {
            focusTableAnchor();
          }
        }

        return isOnAnchor || hasActiveFilters;
      },
      // Only an arrow press may consume the post-Escape resume intent; anything
      // Else means the user moved on.
      resetEscapeResume = function resetEscapeResume(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (!["ArrowDown", "ArrowUp", "j", "k"].includes(event.key)) {
          Reflect.set(escapeResumeNoteIdRef, "current", undefined);
        }
      },
      // A checkbox is a form control but has no caret or text of its own, so it
      // Must not swallow the table's single-key shortcuts. Scope this to
      // Checkboxes inside the table: checkboxes in dialogs and other screens
      // Keep their existing behaviour.
      buildKeyContext = function buildKeyContext(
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
          tableKeysActive: !slideshowRouteActive && !editorOverlayOpen,
        };
      };
    return {
      buildKeyContext,
      columnDirection,
      doesHandleAnchorEscape,
      doesHandleColumnJump,
      doesHandlePlainColumnPan,
      doesHandleRenameEscape,
      doesHandleReorderShortcut,
      resetEscapeResume,
    };
  },
  tableShortcutColumnHandlersModule = {
    createColumnKeyHandlers,
  };

export default tableShortcutColumnHandlersModule;
