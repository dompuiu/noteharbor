import type NotesTableInteractionsResult from "./notes-table-interactions.types";
import type NotesTableProperties from "./notes-table.types";
import useNotesTableBulkInteractions from "./notes-table-bulk-interactions-hook";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import useNotesTablePreviewInteractions from "./notes-table-preview-interactions-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";
import useTableReorder from "../lib/use-table-reorder";

interface NotesTableInteractionsOptions {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly props: Readonly<
    Pick<NotesTableProperties, "collectionId" | "isNewCollection">
  >;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

type PreviewOptions = Parameters<typeof useNotesTablePreviewInteractions>[0];
type BulkOptions = Parameters<typeof useNotesTableBulkInteractions>[0];
type ReorderOptions = Parameters<typeof useTableReorder>[0];

const buildPreviewOptions = function buildPreviewOptions(
    options: NotesTableInteractionsOptions,
  ): PreviewOptions {
    const { controller, data, props, ui } = options;
    return {
      collectionId: props.collectionId,
      controller,
      data,
      ui,
    };
  },
  buildBulkOptions = function buildBulkOptions(
    options: NotesTableInteractionsOptions,
    preview: ReturnType<typeof useNotesTablePreviewInteractions>,
  ): BulkOptions {
    return {
      collectionId: options.props.collectionId,
      data: options.data,
      isNewCollection: options.props.isNewCollection ?? false,
      preview,
      ui: options.ui,
    };
  },
  buildReorderOptions = function buildReorderOptions(
    options: NotesTableInteractionsOptions,
  ): ReorderOptions {
    const { controller, data, props, ui } = options;
    return {
      collectionId: props.collectionId,
      focusRowByNoteId: controller.focusRowByNoteId,
      focusedRowIdRef: controller.focusedRowIdRef,
      notes: data.notes,
      notesCollectionIdRef: data.notesCollectionIdRef,
      notesRef: data.notesRef,
      reorderRail: ui.reorderRail,
      selectedIdsRef: ui.selectedIdsRef,
      setActionError: data.setActionError,
      setNotes: data.setNotes,
    };
  },
  useNotesTableInteractions = function useNotesTableInteractions(
    options: NotesTableInteractionsOptions,
  ): NotesTableInteractionsResult {
    const preview = useNotesTablePreviewInteractions(
        buildPreviewOptions(options),
      ),
      bulk = useNotesTableBulkInteractions(buildBulkOptions(options, preview)),
      reorder = useTableReorder(buildReorderOptions(options));
    return {
      ...bulk,
      ...preview,
      ...reorder,
      clearRowCursor: options.controller.clearRowCursor,
    };
  };

export default useNotesTableInteractions;
