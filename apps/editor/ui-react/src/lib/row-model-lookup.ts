import type DomainTypes from "../types/domain";
import noteRowModelModule from "./note-row-model";
import noteViewModule from "./note-view";

// Per-note row models are built on demand, when a row first paints, and then
// Cached for the life of this list and geometry. Building all N up front was
// O(N) on every filter or sort even though the virtualizer paints only the
// Window; the cache keeps each model's identity stable across scroll, so a
// Row that stays in the window does not re-render.
const { buildNoteRowModel } = noteRowModelModule,
  { marksForNote } = noteViewModule,
  marksForConditions = function marksForConditions(
    note: DomainTypes.Note,
    conditions: readonly DomainTypes.FilterCondition[],
    searchColumns: readonly DomainTypes.TableColumn[],
  ) {
    if (conditions.length > 0) {
      return marksForNote(note, conditions, { searchColumns });
    }
    return undefined;
  },
  createRowModelLookup = function createRowModelLookup({
    columnWidths,
    columns,
    conditions,
    firstPinnedEndColumnKey,
    lastStickyColumnKey,
    notesById,
    searchColumns,
    stickyLeftByColumn,
    stickyRightByColumn,
  }: {
    columnWidths: Record<string, number>;
    columns: readonly DomainTypes.TableColumn[];
    conditions: readonly DomainTypes.FilterCondition[];
    firstPinnedEndColumnKey: string | undefined;
    lastStickyColumnKey: string | undefined;
    notesById: Map<number, DomainTypes.Note>;
    searchColumns: readonly DomainTypes.TableColumn[];
    stickyLeftByColumn: Record<string, number>;
    stickyRightByColumn: Record<string, number>;
  }) {
    const models = new Map<number, ReturnType<typeof buildNoteRowModel>>(),
      buildModel = function buildModel(noteId: number) {
        const note = notesById.get(noteId);

        if (!note) {
          return;
        }

        {
          const model = buildNoteRowModel({
            columnWidths,
            columns,
            firstPinnedEndColumnKey,
            lastStickyColumnKey,
            marks: marksForConditions(note, conditions, searchColumns),
            note,
            stickyLeftByColumn,
            stickyRightByColumn,
          });

          models.set(noteId, model);
          return model;
        }
      };

    return {
      get(noteId: number) {
        const cached = models.get(noteId);

        if (cached) {
          return cached;
        }

        return buildModel(noteId);
      },
    };
  };

export default createRowModelLookup;
