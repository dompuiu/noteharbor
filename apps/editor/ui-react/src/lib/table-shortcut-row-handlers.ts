// Table row-action, collection and focused-row shortcut handlers for the
// Window keydown listener.
import type TableShortcutTypes from "./table-shortcut-types";
import domTypeGuards from "./dom-guards";
import tableShortcutActionsModule from "./table-shortcut-actions";
import tableShortcutNavigationModule from "./table-shortcut-navigation";

type RowKeyHandlers = TableShortcutTypes["rowKeyHandlers"];
type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];

const { doesApplyFocusedRowShortcut } = tableShortcutActionsModule,
  { focusedRowElementFor } = tableShortcutNavigationModule,
  createRowKeyHandlers = function createRowKeyHandlers(
    options: UseTableShortcutsOptions,
  ): RowKeyHandlers {
    type KeyContext = TableShortcutTypes["keyContext"];

    const {
        canRenameCollection,
        collection,
        collectionId,
        focusedRowIdRef,
        handleCopyNoteDetails,
        handleDeleteNote,
        isCollectionEditing,
        isNewCollection,
        noCollections,
        onCancelCollectionEdit,
        openCreateNote,
        openCreateNoteAfter,
        openEditor,
        openSlideshow,
        orderedNotes,
        renamingCollection,
        rowActionsMenuMapRef,
        rowElementMapRef,
        startCollectionRename,
      } = options,
      doesHandleCreateShortcut = function doesHandleCreateShortcut(
        event: LockedDOMKeyboardEvent,
        isFocusWithinFocusedRow: boolean,
      ): boolean {
        if (event.key !== "a") {
          return false;
        }

        // An empty library has no collection to create a note in. The Add note
        // Button is disabled; the shortcut has to match it. A not-yet-saved
        // Collection has no id to create a note in either.
        if (noCollections || isNewCollection) {
          return true;
        }

        event.preventDefault();

        // "a" opens the create form after the focused row when the cursor is on
        // (or inside) one, otherwise it falls back to the rail's Add note action
        // So the shortcut still works from an empty focus state or right after
        // The row cursor was cleared. This matches the row menu's
        // "Insert note below" item, which advertises the same shortcut.
        if (isFocusWithinFocusedRow && focusedRowIdRef.current !== undefined) {
          openCreateNoteAfter(focusedRowIdRef.current);
        } else {
          openCreateNote();
        }

        return true;
      },
      doesHandleActionsMenuShortcut = function doesHandleActionsMenuShortcut(
        event: LockedDOMKeyboardEvent,
        isFocusWithinFocusedRow: boolean,
      ): boolean {
        if (
          event.key !== "o" ||
          !isFocusWithinFocusedRow ||
          focusedRowIdRef.current === undefined
        ) {
          return false;
        }

        // "o" opens the focused row's actions menu through the menu's own
        // Imperative handle, so it shares the button's open path. Focus may sit
        // On the row or on a control inside it — after Escape returns focus to
        // The actions button, pressing `o` must still reopen the menu.
        const actionsMenu = rowActionsMenuMapRef.current.get(
          focusedRowIdRef.current,
        );

        if (!actionsMenu) {
          return true;
        }

        event.preventDefault();
        actionsMenu.open();
        return true;
      },
      doesHandleCollectionShortcuts = function doesHandleCollectionShortcuts(
        event: LockedDOMKeyboardEvent,
        isFocusWithinFocusedRow: boolean,
      ): boolean {
        // No row cursor: Esc leaves the collection edit mode (the title field
        // Itself handles this with its own key handler), and `e` opens it
        // Instead of a note. A not-yet-saved collection already shows its name
        // Field.
        if (
          event.key === "Escape" &&
          !isFocusWithinFocusedRow &&
          isCollectionEditing &&
          onCancelCollectionEdit
        ) {
          event.preventDefault();
          onCancelCollectionEdit();
          return true;
        }

        if (
          event.key === "e" &&
          !isFocusWithinFocusedRow &&
          collection &&
          canRenameCollection &&
          Number.isInteger(collectionId) &&
          !isNewCollection &&
          !isCollectionEditing &&
          !renamingCollection
        ) {
          event.preventDefault();
          startCollectionRename();
          return true;
        }

        return true;
      },
      handleFocusedRowShortcuts = function handleFocusedRowShortcuts(
        event: LockedDOMKeyboardEvent,
        isRowCheckboxFocused: boolean,
      ): void {
        const focusedNote = orderedNotes.find(
          (note) => note.id === focusedRowIdRef.current,
        );

        if (!focusedNote) {
          return;
        }

        doesApplyFocusedRowShortcut({
          event,
          focusedNote,
          handleCopyNoteDetails,
          handleDeleteNote,
          isRowCheckboxFocused,
          openEditor,
          openSlideshow,
        });
      },
      // The keys that need a row: create, the actions menu, the collection keys
      // When no row has focus, and the focused row's own shortcuts.
      handleRowKeys = function handleRowKeys(
        event: LockedDOMKeyboardEvent,
        context: KeyContext,
      ): void {
        const focusedRowId = focusedRowIdRef.current,
          focusedRowElement = focusedRowElementFor(
            rowElementMapRef.current,
            focusedRowId,
          ),
          { activeElement } = document,
          // Focusing any control inside a row bubbles focus to the row, so the
          // Row cursor can still be "on" a row while a nested button holds focus.
          // `contains` keeps `a` inserting after that row instead of treating it
          // As no row at all.
          isFocusWithinFocusedRow =
            focusedRowElement?.contains(activeElement) === true;

        if (
          doesHandleCreateShortcut(event, isFocusWithinFocusedRow) ||
          doesHandleActionsMenuShortcut(event, isFocusWithinFocusedRow)
        ) {
          return;
        }

        {
          // A row checkbox is a nested control with no text of its own. Treat it
          // Like the row for the single-key shortcuts, while Space keeps toggling
          // The selection and the arrow keys keep walking the table.
          const isRowCheckboxFocused =
              context.tableCheckboxFocused &&
              focusedRowElement?.contains(activeElement) === true,
            rowHasFocus =
              focusedRowElement !== undefined &&
              (activeElement ===
                domTypeGuards.requireElement(focusedRowElement) ||
                isRowCheckboxFocused);

          if (rowHasFocus) {
            handleFocusedRowShortcuts(event, isRowCheckboxFocused);
          } else {
            doesHandleCollectionShortcuts(event, isFocusWithinFocusedRow);
          }
        }
      };
    return { handleRowKeys };
  },
  tableShortcutRowHandlersModule = {
    createRowKeyHandlers,
  };

export default tableShortcutRowHandlersModule;
