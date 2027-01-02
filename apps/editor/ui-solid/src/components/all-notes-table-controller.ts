import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type TableViewTypes from "../types/table-view";
import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import allNotesScreenModel from "../lib/all-notes-screen-model";
import allNotesTableKeyboardModule from "./all-notes-table-keyboard";
import allNotesTableReferencesModule from "./all-notes-table-references";
import { untrack } from "solid-js";
import useAllNotesTableEffects from "../lib/use-all-notes-table-effects";
import useNotesTable from "../lib/use-notes-table";
import useTableRowHandlers from "../lib/use-table-row-handlers";

type AllNotesRowsProperties = AllNotesScreenTypes["AllNotesRowsProperties"];
type NotesTableOptions = Parameters<typeof useNotesTable>[0];
type RowHandlerOptions = Parameters<typeof useTableRowHandlers>[0];
type NotesTable = ReturnType<typeof useNotesTable>;
type AllNotesTableReferences = ReturnType<
  typeof allNotesTableReferencesModule.createAllNotesTableReferences
>;
type ShortcutsHelpState = ReturnType<
  typeof allNotesTableReferencesModule.createShortcutsHelpState
>;

interface AllNotesTableBase {
  readonly references: AllNotesTableReferences;
  readonly readRowActionsMenuMapRef: () => ReturnType<
    typeof useTableRowHandlers
  >["rowActionsMenuMapRef"];
  readonly readTable: () => NotesTable;
  readonly rowHandlers: TableViewTypes.RowHandlers;
  readonly shortcutsHelp: ShortcutsHelpState;
}

interface AllNotesTableModel {
  readonly effectiveSortKey: () => string;
  readonly isEmptyView: () => boolean;
  readonly readTable: () => NotesTable;
  readonly references: AllNotesTableReferences;
  readonly rowHandlers: TableViewTypes.RowHandlers;
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  readonly showShortcutsHelp: () => boolean;
  readonly summary: () => string;
}

const { allNotesDefaultSortKey } = allNotesColumnsModule,
  { noop } = allNotesScreenHelpers,
  { allNotesSummary } = allNotesScreenModel,
  { createAllNotesTableReferences, createShortcutsHelpState } =
    allNotesTableReferencesModule,
  { useAllNotesTableKeyboard } = allNotesTableKeyboardModule,
  createNotesTableCallbacks = function createNotesTableCallbacks(
    properties: AllNotesRowsProperties,
    references: AllNotesTableReferences,
  ): Pick<NotesTableOptions, "onFocusAnchor" | "onSearchAll"> {
    return {
      onFocusAnchor: (): void => {
        references.focusAnchorReference.current?.focus({
          preventScroll: true,
        });
      },
      onSearchAll: (): void => {
        properties.onSearchAll();
      },
    };
  },
  createNotesTableOptions = function createNotesTableOptions(
    properties: AllNotesRowsProperties,
    references: AllNotesTableReferences,
  ): NotesTableOptions {
    return {
      ...createNotesTableCallbacks(properties, references),
      allRows: () => properties.allNotes,
      columns: () => properties.columns,
      conditions: () => properties.conditions,
      hasActiveFilters: () => properties.hasActiveFilters,
      resetKey: undefined,
      rows: () => properties.notes,
      searchColumns: () => properties.searchColumns,
    };
  },
  openNoteById = function openNoteById(
    properties: AllNotesRowsProperties,
    readTable: () => NotesTable,
    noteId: number,
  ): void {
    const note = properties.notes.find((entry) => entry.id === noteId);
    if (!note) {
      return;
    }
    readTable().cursor.markActiveNote(note.id);
    properties.onOpenNote(note);
  },
  createTagFilterCallback = function createTagFilterCallback(
    properties: AllNotesRowsProperties,
  ): Pick<RowHandlerOptions, "applyTagFilter"> {
    return {
      applyTagFilter: (tagName, options): void => {
        properties.onApplyTagFilter(tagName, options);
      },
    };
  },
  createCopyAndEditActions = function createCopyAndEditActions(
    properties: AllNotesRowsProperties,
  ): Pick<RowHandlerOptions, "copyNote" | "editNote"> {
    return {
      copyNote: (note): void => {
        properties.onCopyNote(note);
      },
      editNote: (noteId): void => {
        properties.onEditNote(noteId);
      },
    };
  },
  createDeleteAndMoveActions = function createDeleteAndMoveActions(
    properties: AllNotesRowsProperties,
  ): Pick<RowHandlerOptions, "deleteNote" | "moveNote"> {
    return {
      deleteNote: (noteId): void => {
        properties.onDeleteNote(noteId);
      },
      moveNote: (noteId): void => {
        properties.onMoveNote(noteId);
      },
    };
  },
  createRowHandlerOpenAction = function createRowHandlerOpenAction(
    properties: AllNotesRowsProperties,
    readTable: () => NotesTable,
  ): Pick<RowHandlerOptions, "openNote"> {
    return {
      openNote: (noteId): void => {
        openNoteById(properties, readTable, noteId);
      },
    };
  },
  createRowHandlerReferenceOptions = function createRowHandlerReferenceOptions(
    readTable: () => NotesTable,
    references: AllNotesTableReferences,
  ): Pick<
    RowHandlerOptions,
    | "cursor"
    | "focusedRowIdRef"
    | "lastRowFocusNoteIdRef"
    | "mouseFocusSuppressRef"
  > {
    const table = readTable();
    return {
      cursor: table.cursor,
      focusedRowIdRef: table.cursor.focusedRowIdRef,
      lastRowFocusNoteIdRef: references.lastRowFocusNoteIdReference,
      mouseFocusSuppressRef: references.mouseFocusSuppressReference,
    };
  },
  createRowHandlerOptions = function createRowHandlerOptions(
    properties: AllNotesRowsProperties,
    readTable: () => NotesTable,
    references: AllNotesTableReferences,
  ): RowHandlerOptions {
    return {
      ...createTagFilterCallback(properties),
      ...createCopyAndEditActions(properties),
      ...createDeleteAndMoveActions(properties),
      ...createRowHandlerOpenAction(properties, readTable),
      ...createRowHandlerReferenceOptions(readTable, references),
      hideThumbPreview: noop,
      insertNoteAfter: noop,
      reorderNote: noop,
      showThumbPreview: noop,
      toggleNote: noop,
    };
  },
  useAllNotesTableCursorEffects = function useAllNotesTableCursorEffects(
    properties: AllNotesRowsProperties,
    readTable: () => NotesTable,
  ): void {
    const table = readTable();
    useAllNotesTableEffects.useAllNotesStaleCursor({
      conditions: () => properties.conditions,
      cursor: table.cursor,
      sortDirection: () => properties.sortDirection,
      sortKey: () => properties.sortKey,
      visibleColumnKeys: () => properties.visibleColumnKeys,
    });
    useAllNotesTableEffects.useAllNotesDocumentFocus(table.cursor);
  },
  useAllNotesTableSlideshowEffects = function useAllNotesTableSlideshowEffects(
    properties: AllNotesRowsProperties,
    references: AllNotesTableReferences,
    readTable: () => NotesTable,
  ): void {
    useAllNotesTableEffects.useAllNotesSlideshowRestore({
      cursor: readTable().cursor,
      notes: () => properties.notes,
      previousSlideshowActiveRef: references.previousSlideshowActiveReference,
      slideshowActive: () => properties.slideshowActive,
    });
  },
  allNotesTableSummary = function allNotesTableSummary(
    properties: AllNotesRowsProperties,
    readTable: () => NotesTable,
  ): string {
    return allNotesSummary({
      collectionCount: properties.collectionCount,
      findStatus: readTable().find.status(),
      noteCount: properties.notes.length,
      sortDirection: properties.sortDirection,
      sortKey: properties.sortKey,
      totalCount: properties.totalCount,
    });
  },
  createAllNotesTableModel = function createAllNotesTableModel(
    properties: AllNotesRowsProperties,
    base: AllNotesTableBase,
  ): AllNotesTableModel {
    return {
      effectiveSortKey: (): string =>
        properties.sortKey ?? allNotesDefaultSortKey,
      isEmptyView: (): boolean => properties.notes.length === 0,
      readTable: base.readTable,
      references: base.references,
      rowHandlers: base.rowHandlers,
      setShowShortcutsHelp: base.shortcutsHelp.setShowShortcutsHelp,
      showShortcutsHelp: base.shortcutsHelp.showShortcutsHelp,
      summary: (): string => allNotesTableSummary(properties, base.readTable),
    };
  },
  useAllNotesTableBase = function useAllNotesTableBase(
    properties: AllNotesRowsProperties,
  ): AllNotesTableBase {
    const wasSlideshowActive = untrack(
        (): boolean => properties.slideshowActive,
      ),
      references = createAllNotesTableReferences(wasSlideshowActive),
      shortcutsHelp = createShortcutsHelpState(),
      table = useNotesTable(createNotesTableOptions(properties, references)),
      rowModel = useTableRowHandlers(
        createRowHandlerOptions(properties, () => table, references),
      );
    return {
      readRowActionsMenuMapRef: () => rowModel.rowActionsMenuMapRef,
      readTable: () => table,
      references,
      rowHandlers: rowModel.rowHandlers,
      shortcutsHelp,
    };
  },
  useAllNotesTableController = function useAllNotesTableController(
    properties: AllNotesRowsProperties,
  ): AllNotesTableModel {
    const base = useAllNotesTableBase(properties);
    useAllNotesTableCursorEffects(properties, base.readTable);
    useAllNotesTableSlideshowEffects(
      properties,
      base.references,
      base.readTable,
    );
    useAllNotesTableKeyboard(properties, base);
    return createAllNotesTableModel(properties, base);
  },
  allNotesTableControllerModule = {
    useAllNotesTableController,
  };

export default allNotesTableControllerModule;
