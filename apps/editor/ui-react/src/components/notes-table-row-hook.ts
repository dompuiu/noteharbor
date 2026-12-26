import noteRunsModule, { type NoteRun } from "../lib/note-runs";
import type TableViewTypes from "../types/table-view";
import chooseLazy from "../lib/choose-lazy";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableInteractions from "./notes-table-interactions-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";
import useTableRowHandlers from "../lib/use-table-row-handlers";

interface NotesTableRowStateOptions {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly interactions: Readonly<ReturnType<typeof useNotesTableInteractions>>;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

interface NotesTableRowStateResult {
  readonly rowActionsMenuMapRef: LockedReferenceObject<
    Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
  >;
  readonly rowHandlers: TableViewTypes.RowHandlers;
  readonly selectionReorderRun: NoteRun | undefined;
}

type RowHandlerOptions = Parameters<typeof useTableRowHandlers>[0];
type RowHandlerPointerProperties = Pick<
  RowHandlerOptions,
  | "applyTagFilter"
  | "focusedRowIdRef"
  | "lastRowFocusNoteIdRef"
  | "mouseFocusSuppressRef"
  | "registerRowElement"
  | "setActiveNoteId"
>;
type RowHandlerInteractionProperties = Pick<
  RowHandlerOptions,
  | "handleCopyNoteDetails"
  | "handleDeleteNote"
  | "handleRowReorder"
  | "hideThumbPreview"
  | "openCreateNoteAfter"
  | "openEditor"
  | "openMoveForNote"
  | "openSlideshow"
  | "showThumbPreview"
  | "thumbPreviewElementMapRef"
  | "toggleNote"
>;

const { selectedRunFor } = noteRunsModule,
  buildRowHandlerPointerProperties = function buildRowHandlerPointerProperties(
    controller: NotesTableRowStateOptions["controller"],
    data: NotesTableRowStateOptions["data"],
  ): RowHandlerPointerProperties {
    return {
      applyTagFilter: data.applyTagFilter,
      focusedRowIdRef: controller.focusedRowIdRef,
      lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
      mouseFocusSuppressRef: data.mouseFocusSuppressRef,
      registerRowElement: controller.cursor.registerRowElement,
      setActiveNoteId: controller.setActiveNoteId,
    };
  },
  createCopyDetailsHandler = function createCopyDetailsHandler(
    interactions: NotesTableRowStateOptions["interactions"],
  ): (note: Parameters<RowHandlerOptions["handleCopyNoteDetails"]>[0]) => void {
    return function handleCopyDetails(note): void {
      void interactions.handleCopyNoteDetails(note);
    };
  },
  buildRowHandlerInteractionProperties =
    function buildRowHandlerInteractionProperties(
      interactions: NotesTableRowStateOptions["interactions"],
      ui: NotesTableRowStateOptions["ui"],
    ): RowHandlerInteractionProperties {
      return {
        handleCopyNoteDetails: createCopyDetailsHandler(interactions),
        handleDeleteNote: interactions.handleDeleteNote,
        handleRowReorder: interactions.handleRowReorder,
        hideThumbPreview: interactions.hideThumbPreview,
        openCreateNoteAfter: interactions.openCreateNoteAfter,
        openEditor: interactions.openEditor,
        openMoveForNote: interactions.openMoveForNote,
        openSlideshow: interactions.openSlideshow,
        showThumbPreview: interactions.showThumbPreview,
        thumbPreviewElementMapRef: interactions.thumbPreviewElementMapRef,
        toggleNote: ui.toggleNote,
      };
    },
  buildRowHandlerOptions = function buildRowHandlerOptions(
    options: NotesTableRowStateOptions,
  ): RowHandlerOptions {
    return {
      ...buildRowHandlerPointerProperties(options.controller, options.data),
      ...buildRowHandlerInteractionProperties(options.interactions, options.ui),
    };
  },
  useNotesTableRowState = function useNotesTableRowState({
    controller,
    data,
    interactions,
    ui,
  }: NotesTableRowStateOptions): NotesTableRowStateResult {
    // The bulk bar and Alt+Up/Down share one unit: the whole selection when it
    // Is contiguous, nothing when it has gaps. The run stays computed while an
    // Order save is in flight so the bar's arrows never unmount under focus.
    const selectionReorderRun = chooseLazy(
        ui.reorderRail,
        () => selectedRunFor(data.notes, ui.selectedIdSet),
        (): undefined => undefined,
      ),
      { rowActionsMenuMapRef, rowHandlers } = useTableRowHandlers(
        buildRowHandlerOptions({ controller, data, interactions, ui }),
      );
    return { rowActionsMenuMapRef, rowHandlers, selectionReorderRun };
  };

export default useNotesTableRowState;
