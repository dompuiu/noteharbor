import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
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
  ): Record<string, readonly string[]> | undefined {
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
    readonly columnWidths: Readonly<Record<string, number>>;
    readonly columns: readonly DomainTypes.TableColumn[];
    readonly conditions: readonly DomainTypes.FilterCondition[];
    readonly firstPinnedEndColumnKey: string | undefined;
    readonly lastStickyColumnKey: string | undefined;
    readonly notesById: Readonly<Map<number, DomainTypes.Note>>;
    readonly searchColumns: readonly DomainTypes.TableColumn[];
    readonly stickyLeftByColumn: Readonly<Record<string, number>>;
    readonly stickyRightByColumn: Readonly<Record<string, number>>;
  }): {
    get: (noteId: number) =>
      | {
          cells: Map<string, TableViewTypes.StickyCellAttributes>;
          frontThumb: string | undefined;
          marks: Readonly<Record<string, readonly string[]>>;
          tagPlan:
            | {
                visibleTags: readonly DomainTypes.Tag[];
                hiddenTags: readonly DomainTypes.Tag[];
              }
            | undefined;
        }
      | undefined;
  } {
    const models = new Map<number, ReturnType<typeof buildNoteRowModel>>(),
      buildModel = function buildModel(noteId: number):
        | {
            cells: Map<string, TableViewTypes.StickyCellAttributes>;
            frontThumb: string | undefined;
            marks: Readonly<Record<string, readonly string[]>>;
            tagPlan:
              | {
                  visibleTags: readonly DomainTypes.Tag[];
                  hiddenTags: readonly DomainTypes.Tag[];
                }
              | undefined;
          }
        | undefined {
        const note = notesById.get(noteId);

        if (!note) {
          return undefined;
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
      get(noteId: number):
        | {
            cells: Map<string, TableViewTypes.StickyCellAttributes>;
            frontThumb: string | undefined;
            marks: Readonly<Record<string, readonly string[]>>;
            tagPlan:
              | {
                  visibleTags: readonly DomainTypes.Tag[];
                  hiddenTags: readonly DomainTypes.Tag[];
                }
              | undefined;
          }
        | undefined {
        const cached = models.get(noteId);

        if (cached) {
          return cached;
        }

        return buildModel(noteId);
      },
    };
  };

export default createRowModelLookup;
