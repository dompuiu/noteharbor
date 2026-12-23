// Table selection, row-escape and header key handlers for the window keydown
// Listener.
import type TableShortcutTypes from "./table-shortcut-types";
import editableElementModule from "./editable-element";
import tableShortcutActionsModule from "./table-shortcut-actions";
import tableShortcutNavigationModule from "./table-shortcut-navigation";

type SelectionKeyHandlers = TableShortcutTypes["selectionKeyHandlers"];
type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];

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
  createSelectionKeyHandlers = function createSelectionKeyHandlers(
    options: UseTableShortcutsOptions,
  ): SelectionKeyHandlers {
    type KeyContext = TableShortcutTypes["keyContext"];

    const {
        activeNoteId,
        bulkBarRef,
        clearRowCursor,
        clearSelection,
        escapeResumeNoteIdRef,
        focusRowByNoteId,
        focusTableAnchor,
        moveRowFocus,
        orderedNotes,
        pageTable,
        selectAllRef,
        selectedIdsRef,
        selectionTabArmedRef,
        tableFocusAnchorRef,
        tableScreenRef,
        tableShellRef,
      } = options,
      armSelectionTabForRowMove = function armSelectionTabForRowMove(
        noteId: number | undefined,
      ): void {
        // With a selection on screen, moving the row cursor makes the bar the
        // Next Tab stop again. The cursor calls this after the target row has
        // Focus, including a virtualized row that had to mount first.
        if (noteId === undefined || selectedIdsRef.current.length === 0) {
          return;
        }

        Reflect.set(selectionTabArmedRef, "current", true);
      },
      doesHandleRowNavigation = function doesHandleRowNavigation(
        event: LockedDOMKeyboardEvent,
      ): boolean {
        return (
          doesHandleEscapeResumeKey({
            escapeResumeNoteIdRef,
            event,
            focusRowByNoteId,
            tableFocusAnchorRef,
          }) ||
          doesHandleRowStepKey({
            armSelectionTabForRowMove,
            event,
            moveRowFocus,
          }) ||
          doesHandleRowPageKey({
            armSelectionTabForRowMove,
            event,
            pageTable,
          }) ||
          doesHandleRowEdgeKey({
            armSelectionTabForRowMove,
            event,
            focusRowByNoteId,
            orderedNotes,
          })
        );
      },
      doesHandleRowEscape = function doesHandleRowEscape(
        event: LockedDOMKeyboardEvent,
      ): boolean {
        // Escape anywhere in a row — the row itself or a control inside it,
        // Such as the checkbox, the denomination link or the actions button —
        // Drops the row cursor and returns focus to the table anchor. Menus
        // And popovers that own Escape stop the event before it reaches here,
        // So they still close first. The anchor is focused explicitly (rather
        // Than just blurring) so a following Tab press lands on the header's
        // "select all" checkbox, and a further Escape can still clear filters.
        if (
          event.key !== "Escape" ||
          !(event.target instanceof HTMLElement) ||
          !event.target.closest("tr.table-row-link")
        ) {
          return false;
        }

        event.preventDefault();
        focusTableAnchor();
        clearRowCursor();
        return true;
      },
      focusBulkBarExitTarget = function focusBulkBarExitTarget(
        mouseOnlyResumeId: number | undefined,
      ): void {
        // The bar unmounts with the selection, so hand focus back before it
        // Goes. With a live row cursor (the painted highlight, not just the
        // Focus memory a mouse click leaves) the cursor survives and the next
        // Escape drops it; without one (select-all, then Tab) the anchor is the
        // Only sensible place left.
        let cursorId: number | undefined = activeNoteId;
        if (
          activeNoteId === undefined ||
          orderedNotes.every((note) => note.id !== activeNoteId)
        ) {
          cursorId = undefined;
        }

        if (cursorId !== undefined) {
          focusRowByNoteId(cursorId);
          return;
        }

        if (mouseOnlyResumeId !== undefined) {
          Reflect.set(escapeResumeNoteIdRef, "current", mouseOnlyResumeId);
        }

        focusTableAnchor();
      },
      doesHandleSelectionEscape = function doesHandleSelectionEscape(
        event: LockedDOMKeyboardEvent,
      ): boolean {
        // Selection is a level above the row cursor. Escape with a selection
        // On screen drops the selection and leaves focus (and the cursor)
        // Alone, so a second Escape is what sends the cursor to the anchor.
        // Only surfaces that belong to the table's selection respond: rows,
        // The selection bar, the header's select-all checkbox, the anchor,
        // And the screen chrome above the table. Text fields keep their own
        // Escape.
        if (
          event.key !== "Escape" ||
          selectedIdsRef.current.length === 0 ||
          !(event.target instanceof Element)
        ) {
          return false;
        }

        const selectionTarget = event.target,
          isPageBackgroundFocused = isPageBackgroundTarget(selectionTarget),
          // A text field inside a row still owns its own Escape.
          isCheckbox =
            selectionTarget instanceof HTMLInputElement &&
            selectionTarget.type === "checkbox",
          targets = classifySelectionEscapeTarget({
            selectAllRef,
            tableFocusAnchorRef,
            tableScreenRef,
            tableShellRef,
            target: selectionTarget,
          });

        if (!isCheckbox && isEditableElement(selectionTarget)) {
          return false;
        }

        if (!isSelectionEscapeSurface(targets)) {
          return false;
        }

        applySelectionEscape({
          activeNoteId,
          clearSelection,
          escapeResumeNoteIdRef,
          event,
          focusBulkBarExitTarget,
          focusTableAnchor,
          isPageBackgroundFocused,
          selectedIdsRef,
          target: targets,
        });
        return true;
      },
      doesHandleTabToBulkBar = function doesHandleTabToBulkBar({
        event,
        tableKeysActive,
      }: KeyContext): boolean {
        if (
          event.key !== "Tab" ||
          event.shiftKey ||
          !tableKeysActive ||
          !(event.target instanceof Node) ||
          tableShellRef.current?.contains(event.target) !== true ||
          !selectionTabArmedRef.current ||
          selectedIdsRef.current.length === 0
        ) {
          return false;
        }

        // A fresh selection (or a row-cursor move while one exists) puts the
        // Selection bar at the front of the table's tab cycle: the next Tab
        // Enters its first enabled control instead of walking the row's
        // Checkbox and links.
        const firstBarItem = bulkBarRef.current?.querySelector(
          "button:not([disabled]):not([tabindex='-1'])",
        );

        if (!(firstBarItem instanceof HTMLElement)) {
          return false;
        }

        event.preventDefault();
        Reflect.set(selectionTabArmedRef, "current", false);
        firstBarItem.focus();
        return true;
      },
      doesHandleHeaderEscape = function doesHandleHeaderEscape({
        editable,
        event,
        tableCheckboxFocused,
      }: KeyContext): boolean {
        if (
          event.key !== "Escape" ||
          !(editable || tableCheckboxFocused) ||
          !(event.target instanceof Element) ||
          !event.target.closest("thead")
        ) {
          return false;
        }

        event.preventDefault();
        // Leave the filter (or the select-all checkbox) and land straight on the
        // First row (Esc behaves like ArrowDown here). With no rows to land on,
        // Fall back to the focus anchor so a further Escape can still clear the
        // Filters.
        if (orderedNotes.length > 0) {
          focusRowByNoteId(orderedNotes[0].id);
        } else {
          focusTableAnchor();
          clearRowCursor();
        }
        return true;
      };
    return {
      doesHandleHeaderEscape,
      doesHandleRowEscape,
      doesHandleRowNavigation,
      doesHandleSelectionEscape,
      doesHandleTabToBulkBar,
    };
  },
  tableShortcutSelectionHandlersModule = {
    createSelectionKeyHandlers,
  };

export default tableShortcutSelectionHandlersModule;
