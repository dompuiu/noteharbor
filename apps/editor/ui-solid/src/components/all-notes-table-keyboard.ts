import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type allNotesTableReferencesModule from "./all-notes-table-references";
import useAllNotesKeyboard from "../lib/use-all-notes-keyboard";
import type useNotesTable from "../lib/use-notes-table";
import type useTableRowHandlers from "../lib/use-table-row-handlers";

type AllNotesRowsProperties = AllNotesScreenTypes["AllNotesRowsProperties"];
type KeyboardOptions = Parameters<typeof useAllNotesKeyboard>[0];
type NotesTable = ReturnType<typeof useNotesTable>;
type AllNotesTableReferences = ReturnType<
  typeof allNotesTableReferencesModule.createAllNotesTableReferences
>;
type ShortcutsHelpState = ReturnType<
  typeof allNotesTableReferencesModule.createShortcutsHelpState
>;

interface KeyboardBase {
  readonly readRowActionsMenuMapRef: () => ReturnType<
    typeof useTableRowHandlers
  >["rowActionsMenuMapRef"];
  readonly readTable: () => NotesTable;
  readonly references: AllNotesTableReferences;
  readonly shortcutsHelp: ShortcutsHelpState;
}

const createKeyboardEditActions = function createKeyboardEditActions(
    properties: AllNotesRowsProperties,
  ): Pick<KeyboardOptions, "copyNote" | "deleteNote" | "editNote"> {
    return {
      copyNote: (note): void => {
        properties.onCopyNote(note);
      },
      deleteNote: (noteId): void => {
        properties.onDeleteNote(noteId);
      },
      editNote: (noteId): void => {
        properties.onEditNote(noteId);
      },
    };
  },
  createKeyboardCreateActions = function createKeyboardCreateActions(
    properties: AllNotesRowsProperties,
  ): Pick<KeyboardOptions, "allowCreateNote" | "openCreateNote"> {
    return {
      allowCreateNote: (): boolean => properties.collectionCount > 0,
      openCreateNote: (): void => {
        properties.onAddNote();
      },
    };
  },
  createKeyboardFilterActions = function createKeyboardFilterActions(
    properties: AllNotesRowsProperties,
    shortcutsHelp: ShortcutsHelpState,
  ): Pick<
    KeyboardOptions,
    | "hasActiveFilters"
    | "onClearFilters"
    | "setShowShortcutsHelp"
    | "slideshowActive"
  > {
    return {
      hasActiveFilters: () => properties.hasActiveFilters,
      onClearFilters: (): void => {
        properties.onClearFilters();
      },
      setShowShortcutsHelp: shortcutsHelp.setShowShortcutsHelp,
      slideshowActive: () => properties.slideshowActive,
    };
  },
  createKeyboardEditingOptions = function createKeyboardEditingOptions(
    properties: AllNotesRowsProperties,
    base: KeyboardBase,
  ): Pick<
    KeyboardOptions,
    "columnPan" | "cursor" | "editorOverlayOpen" | "filterBarRef" | "find"
  > {
    const table = base.readTable();
    return {
      columnPan: table.columnPan,
      cursor: table.cursor,
      editorOverlayOpen: (): boolean => properties.editorOverlayOpen,
      filterBarRef: base.references.filterBarReference,
      find: table.find,
    };
  },
  createKeyboardFocusOptions = function createKeyboardFocusOptions(
    properties: AllNotesRowsProperties,
    base: KeyboardBase,
  ): Pick<
    KeyboardOptions,
    | "focusedRowIdRef"
    | "orderedNotes"
    | "rowActionsMenuMapRef"
    | "showShortcutsHelp"
    | "tableFocusAnchorRef"
  > {
    const table = base.readTable();
    return {
      focusedRowIdRef: table.cursor.focusedRowIdRef,
      orderedNotes: () => properties.notes,
      rowActionsMenuMapRef: base.readRowActionsMenuMapRef(),
      showShortcutsHelp: base.shortcutsHelp.showShortcutsHelp,
      tableFocusAnchorRef: base.references.focusAnchorReference,
    };
  },
  createKeyboardOptions = function createKeyboardOptions(
    properties: AllNotesRowsProperties,
    base: KeyboardBase,
  ): KeyboardOptions {
    return {
      ...createKeyboardEditActions(properties),
      ...createKeyboardCreateActions(properties),
      ...createKeyboardFilterActions(properties, base.shortcutsHelp),
      ...createKeyboardEditingOptions(properties, base),
      ...createKeyboardFocusOptions(properties, base),
    };
  },
  useAllNotesTableKeyboard = function useAllNotesTableKeyboard(
    properties: AllNotesRowsProperties,
    base: KeyboardBase,
  ): void {
    useAllNotesKeyboard(createKeyboardOptions(properties, base));
  },
  allNotesTableKeyboardModule = {
    useAllNotesTableKeyboard,
  };

export default allNotesTableKeyboardModule;
