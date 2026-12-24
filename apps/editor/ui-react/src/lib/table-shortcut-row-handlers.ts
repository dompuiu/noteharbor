// Table row-action, collection and focused-row shortcut handlers for the
// Window keydown listener.
import type DomainTypes from "../types/domain";
import type TableShortcutTypes from "./table-shortcut-types";
import domTypeGuards from "./dom-guards";
import tableShortcutActionsModule from "./table-shortcut-actions";
import tableShortcutNavigationModule from "./table-shortcut-navigation";

type RowKeyHandlers = TableShortcutTypes["rowKeyHandlers"];
type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];
type KeyContext = TableShortcutTypes["keyContext"];

interface RowFocusState {
  readonly focusedRowElement: LockedHTMLElement | undefined;
  readonly isFocusWithinFocusedRow: boolean;
}

const { doesApplyFocusedRowShortcut } = tableShortcutActionsModule,
  { focusedRowElementFor } = tableShortcutNavigationModule,
  openCreatedNoteTarget = function openCreatedNoteTarget(
    options: UseTableShortcutsOptions,
    isFocusWithinFocusedRow: boolean,
  ): void {
    const focusNoteId = options.focusedRowIdRef.current;

    if (isFocusWithinFocusedRow && focusNoteId !== undefined) {
      options.openCreateNoteAfter(focusNoteId);
      return;
    }
    options.openCreateNote();
  },
  // An empty library has no collection to create a note in. The Add note
  // Button is disabled; the shortcut has to match it. A not-yet-saved
  // Collection has no id to create a note in either.
  doesHandleCreateShortcut = function doesHandleCreateShortcut(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isFocusWithinFocusedRow: boolean,
  ): boolean {
    if (event.key !== "a") {
      return false;
    }
    if (options.noCollections || options.isNewCollection) {
      return true;
    }
    event.preventDefault();
    openCreatedNoteTarget(options, isFocusWithinFocusedRow);
    return true;
  },
  // "o" opens the focused row's actions menu through the menu's own imperative
  // Handle, so focus may sit on the row or any control inside it.
  doesOpenFocusedRowActionsMenu = function doesOpenFocusedRowActionsMenu(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    focusedRowId: number,
  ): boolean {
    const actionsMenu = options.rowActionsMenuMapRef.current.get(focusedRowId);

    if (!actionsMenu) {
      return true;
    }
    event.preventDefault();
    actionsMenu.open();
    return true;
  },
  doesHandleActionsMenuShortcut = function doesHandleActionsMenuShortcut(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isFocusWithinFocusedRow: boolean,
  ): boolean {
    const focusedRowId = options.focusedRowIdRef.current;

    if (
      event.key !== "o" ||
      !isFocusWithinFocusedRow ||
      focusedRowId === undefined
    ) {
      return false;
    }
    return doesOpenFocusedRowActionsMenu(options, event, focusedRowId);
  },
  doesHandleCollectionEditEscape = function doesHandleCollectionEditEscape(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isFocusWithinFocusedRow: boolean,
  ): boolean {
    if (
      event.key !== "Escape" ||
      isFocusWithinFocusedRow ||
      !options.isCollectionEditing ||
      !options.onCancelCollectionEdit
    ) {
      return false;
    }
    event.preventDefault();
    options.onCancelCollectionEdit();
    return true;
  },
  canRenameCollectionFromKey = function canRenameCollectionFromKey(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isFocusWithinFocusedRow: boolean,
  ): boolean {
    return (
      event.key === "e" &&
      !isFocusWithinFocusedRow &&
      Boolean(options.collection) &&
      options.canRenameCollection &&
      Number.isInteger(options.collectionId) &&
      !options.isNewCollection &&
      !options.isCollectionEditing &&
      !options.renamingCollection
    );
  },
  doesHandleCollectionRenameKey = function doesHandleCollectionRenameKey(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isFocusWithinFocusedRow: boolean,
  ): boolean {
    if (!canRenameCollectionFromKey(options, event, isFocusWithinFocusedRow)) {
      return false;
    }
    event.preventDefault();
    options.startCollectionRename();
    return true;
  },
  doesHandleCollectionShortcuts = function doesHandleCollectionShortcuts(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isFocusWithinFocusedRow: boolean,
  ): boolean {
    if (
      doesHandleCollectionEditEscape(options, event, isFocusWithinFocusedRow)
    ) {
      return true;
    }
    return doesHandleCollectionRenameKey(
      options,
      event,
      isFocusWithinFocusedRow,
    );
  },
  focusedNoteForRow = function focusedNoteForRow(
    options: UseTableShortcutsOptions,
  ): DomainTypes.Note | undefined {
    return options.orderedNotes.find(
      (note) => note.id === options.focusedRowIdRef.current,
    );
  },
  handleFocusedRowShortcuts = function handleFocusedRowShortcuts(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    isRowCheckboxFocused: boolean,
  ): void {
    const focusedNote = focusedNoteForRow(options);

    if (!focusedNote) {
      return;
    }
    doesApplyFocusedRowShortcut({
      event,
      focusedNote,
      handleCopyNoteDetails: options.handleCopyNoteDetails,
      handleDeleteNote: options.handleDeleteNote,
      isRowCheckboxFocused,
      openEditor: options.openEditor,
      openSlideshow: options.openSlideshow,
    });
  },
  rowFocusStateFor = function rowFocusStateFor(
    options: UseTableShortcutsOptions,
  ): RowFocusState {
    const focusedRowId = options.focusedRowIdRef.current,
      focusedRowElement = focusedRowElementFor(
        options.rowElementMapRef.current,
        focusedRowId,
      ),
      { activeElement } = document;

    return {
      focusedRowElement,
      isFocusWithinFocusedRow:
        focusedRowElement?.contains(activeElement) === true,
    };
  },
  doesRowHaveKeyboardFocus = function doesRowHaveKeyboardFocus(
    focusState: RowFocusState,
    isRowCheckboxFocused: boolean,
  ): boolean {
    const { focusedRowElement } = focusState;

    return (
      focusedRowElement !== undefined &&
      (document.activeElement ===
        domTypeGuards.requireElement(focusedRowElement) ||
        isRowCheckboxFocused)
    );
  },
  handleRowKeysFocus = function handleRowKeysFocus(
    options: UseTableShortcutsOptions,
    context: KeyContext,
    focusState: RowFocusState,
  ): void {
    const isRowCheckboxFocused =
      context.tableCheckboxFocused &&
      focusState.focusedRowElement?.contains(document.activeElement) === true;

    if (doesRowHaveKeyboardFocus(focusState, isRowCheckboxFocused)) {
      handleFocusedRowShortcuts(options, context.event, isRowCheckboxFocused);
    } else {
      doesHandleCollectionShortcuts(
        options,
        context.event,
        focusState.isFocusWithinFocusedRow,
      );
    }
  },
  handleRowKeys = function handleRowKeys(
    options: UseTableShortcutsOptions,
    event: LockedDOMKeyboardEvent,
    context: KeyContext,
  ): void {
    const focusState = rowFocusStateFor(options),
      { isFocusWithinFocusedRow } = focusState;

    if (
      doesHandleCreateShortcut(options, event, isFocusWithinFocusedRow) ||
      doesHandleActionsMenuShortcut(options, event, isFocusWithinFocusedRow)
    ) {
      return;
    }
    handleRowKeysFocus(options, context, focusState);
  },
  createRowKeyHandlers = function createRowKeyHandlers(
    options: UseTableShortcutsOptions,
  ): RowKeyHandlers {
    return { handleRowKeys: handleRowKeys.bind(undefined, options) };
  },
  tableShortcutRowHandlersModule = {
    createRowKeyHandlers,
  };

export default tableShortcutRowHandlersModule;
