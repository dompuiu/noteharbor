import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import noteRowModelModule from "./note-row-model";
import noteViewModule from "./note-view";

// Per-note row models are built on demand, when a row first paints, and then
// Cached for the life of this list and geometry. Building all N up front was
// O(N) on every filter or sort even though the virtualizer paints only the
// Window; the cache keeps each model's identity stable across scroll, so a
// Row that stays in the window does not re-render.
type NoteRowModel = TableViewTypes.NoteRowModel;

interface RowModelLookupOptions {
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly firstPinnedEndColumnKey: string | undefined;
  readonly lastStickyColumnKey: string | undefined;
  readonly notesById: Readonly<Map<number, DomainTypes.Note>>;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn: Readonly<Record<string, number>>;
}

interface RowModelLookup {
  readonly get: (noteId: number) => NoteRowModel | undefined;
}

interface RowModelCache {
  readonly get: (noteId: number) => NoteRowModel | undefined;
  readonly set: (noteId: number, model: NoteRowModel) => void;
}

const { buildNoteRowModel } = noteRowModelModule,
  { marksForNote } = noteViewModule,
  marksForConditions = function marksForConditions(
    note: DomainTypes.Note,
    conditions: readonly DomainTypes.FilterCondition[],
    searchColumns: readonly DomainTypes.TableColumn[],
  ): Record<string, readonly string[]> | undefined {
    if (conditions.length > 0) {
      return marksForNote(note, conditions, { searchColumns });
    }
    return undefined;
  },
  rowModelMarks = function rowModelMarks(
    note: DomainTypes.Note,
    options: RowModelLookupOptions,
  ): Readonly<Record<string, readonly string[]>> | undefined {
    return marksForConditions(note, options.conditions, options.searchColumns);
  },
  buildRowModelForNote = function buildRowModelForNote(
    note: DomainTypes.Note,
    options: RowModelLookupOptions,
    models: RowModelCache,
  ): NoteRowModel {
    const model = buildNoteRowModel({
      columnWidths: options.columnWidths,
      columns: options.columns,
      firstPinnedEndColumnKey: options.firstPinnedEndColumnKey,
      lastStickyColumnKey: options.lastStickyColumnKey,
      marks: rowModelMarks(note, options),
      note,
      stickyLeftByColumn: options.stickyLeftByColumn,
      stickyRightByColumn: options.stickyRightByColumn,
    });

    models.set(note.id, model);
    return model;
  },
  buildUncachedRowModel = function buildUncachedRowModel(
    noteId: number,
    options: RowModelLookupOptions,
    models: RowModelCache,
  ): NoteRowModel | undefined {
    const note = options.notesById.get(noteId);

    if (!note) {
      return undefined;
    }
    return buildRowModelForNote(note, options, models);
  },
  getCachedRowModel = function getCachedRowModel(
    noteId: number,
    options: RowModelLookupOptions,
    models: RowModelCache,
  ): NoteRowModel | undefined {
    const cached = models.get(noteId);

    if (cached) {
      return cached;
    }
    return buildUncachedRowModel(noteId, options, models);
  },
  createRowModelLookup = function createRowModelLookup(
    options: RowModelLookupOptions,
  ): RowModelLookup {
    const models = new Map<number, NoteRowModel>();

    return {
      get: (noteId) => getCachedRowModel(noteId, options, models),
    };
  };

export default createRowModelLookup;
