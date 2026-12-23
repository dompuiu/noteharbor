import noteRunsModule, { type NoteRun } from "../lib/note-runs";
import type TableViewTypes from "../types/table-view";
import chooseLazy from "../lib/choose-lazy";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableInteractions from "./notes-table-interactions-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";
import useTableRowHandlers from "../lib/use-table-row-handlers";

const { selectedRunFor } = noteRunsModule,
  useNotesTableRowState = function useNotesTableRowState({
    controller,
    data,
    interactions,
    ui,
  }: {
    readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
    readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
    readonly interactions: Readonly<
      ReturnType<typeof useNotesTableInteractions>
    >;
    readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
  }): {
    readonly rowActionsMenuMapRef: LockedReferenceObject<
      Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
    >;
    readonly rowHandlers: TableViewTypes.RowHandlers;
    readonly selectionReorderRun: NoteRun | undefined;
  } {
    // The bulk bar and Alt+Up/Down share one unit: the whole selection when it
    // Is contiguous, nothing when it has gaps. The run stays computed while an
    // Order save is in flight so the bar's arrows never unmount under focus.
    const selectionReorderRun = chooseLazy(
        ui.reorderRail,
        () => selectedRunFor(data.notes, ui.selectedIdSet),
        (): undefined => {},
      ),
      { rowActionsMenuMapRef, rowHandlers } = useTableRowHandlers({
        applyTagFilter: data.applyTagFilter,
        focusedRowIdRef: controller.focusedRowIdRef,
        handleCopyNoteDetails: (note) =>
          void interactions.handleCopyNoteDetails(note),
        handleDeleteNote: interactions.handleDeleteNote,
        handleRowReorder: interactions.handleRowReorder,
        hideThumbPreview: interactions.hideThumbPreview,
        lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
        mouseFocusSuppressRef: data.mouseFocusSuppressRef,
        openCreateNoteAfter: interactions.openCreateNoteAfter,
        openEditor: interactions.openEditor,
        openMoveForNote: interactions.openMoveForNote,
        openSlideshow: interactions.openSlideshow,
        registerRowElement: controller.cursor.registerRowElement,
        setActiveNoteId: controller.setActiveNoteId,
        showThumbPreview: interactions.showThumbPreview,
        thumbPreviewElementMapRef: interactions.thumbPreviewElementMapRef,
        toggleNote: ui.toggleNote,
      });

    return { rowActionsMenuMapRef, rowHandlers, selectionReorderRun };
  };

export default useNotesTableRowState;
