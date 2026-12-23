import type NotesTableInteractionsResult from "./notes-table-interactions.types";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";
import useTableCommands from "../lib/use-table-commands";
import useTableNoteDeletion from "../lib/use-table-note-deletion";
import useTableSlideshow from "../lib/use-table-slideshow";
import useThumbPreview from "../lib/use-thumb-preview";

interface PreviewInteractionsOptions {
  readonly collectionId: number | undefined;
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

type PreviewInteractionsResult = Pick<
  NotesTableInteractionsResult,
  | "bulkBarExitNoteId"
  | "changeSlideshowIndex"
  | "closePreview"
  | "closeSlideshow"
  | "focusRowActionsButtonByNoteId"
  | "focusRowCheckboxByNoteId"
  | "handleBulkDelete"
  | "handleCopyNoteDetails"
  | "handleDeleteNote"
  | "hideThumbPreview"
  | "jumpPreview"
  | "jumpToPreview"
  | "landFocusAfterDelete"
  | "movePreview"
  | "moveRowFocus"
  | "navigateToTableRoute"
  | "openPreview"
  | "openSlideshow"
  | "pageTable"
  | "pendingSlideshowLandingRef"
  | "setThumbPreviewState"
  | "showThumbPreview"
  | "slideshowFilterConditions"
  | "slideshowIndex"
  | "slideshowNotes"
  | "slideshowOpen"
  | "slideshowRoute"
  | "slideshowRouteActive"
  | "thumbPreviewElementMapRef"
  | "thumbPreviewState"
>;

const useNotesTablePreviewInteractions =
  function useNotesTablePreviewInteractions({
    collectionId,
    controller,
    data,
    ui,
  }: PreviewInteractionsOptions): PreviewInteractionsResult {
    const {
        hideThumbPreview,
        setThumbPreviewState,
        showThumbPreview,
        thumbPreviewElementMapRef,
        thumbPreviewState,
      } = useThumbPreview({ tableScrollRef: controller.tableScrollRef }),
      {
        changeSlideshowIndex,
        closePreview,
        closeSlideshow,
        jumpPreview,
        jumpToPreview,
        movePreview,
        navigateToTableRoute,
        openPreview,
        openSlideshow,
        pendingSlideshowLandingRef,
        slideshowFilterConditions,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        slideshowRoute,
        slideshowRouteActive,
      } = useTableSlideshow({
        collectionId,
        conditions: data.conditions,
        currentRoute: data.currentRoute,
        focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
        loading: data.loading,
        navigate: (url, options) => void data.navigate(url, options),
        notes: data.notes,
        orderedNotes: ui.orderedNotes,
        pathname: data.location.pathname,
        resetColumnScroll: controller.resetColumnScroll,
        setActiveNoteId: controller.setActiveNoteId,
        sortDirection: data.sortDirection,
        sortKey: data.sortKey,
      }),
      {
        bulkBarExitNoteId,
        focusRowActionsButtonByNoteId,
        focusRowCheckboxByNoteId,
        landFocusAfterDelete,
        moveRowFocus,
        pageTable,
      } = useTableCommands({
        activeNoteId: controller.activeNoteId,
        cursor: controller.cursor,
        deferredAnchorFocusRef: data.deferredAnchorFocusRef,
        deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
        filterBarRef: data.filterBarRef,
        focusTableAnchor: ui.focusTableAnchor,
        moveCursorFocus: (offset, options) => {
          controller.moveCursorFocus(offset, options);
        },
        orderedNotes: ui.orderedNotes,
        pageCursor: (direction, options) => {
          controller.pageCursor(direction, options);
        },
        selectedIdsRef: ui.selectedIdsRef,
      }),
      { handleBulkDelete, handleCopyNoteDetails, handleDeleteNote } =
        useTableNoteDeletion({
          collectionId,
          deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
          landFocusAfterDelete,
          loadNotes: data.loadNotes,
          notes: data.notes,
          orderedNotes: ui.orderedNotes,
          pendingSlideshowLandingRef,
          requestConfirmation: ui.requestConfirmation,
          selectedIdSet: ui.selectedIdSet,
          selectedIds: ui.selectedIds,
          setActionError: data.setActionError,
          setNotes: data.setNotes,
          setSelectedIds: ui.setSelectedIds,
          slideshowNotes,
        });

    return {
      bulkBarExitNoteId,
      changeSlideshowIndex,
      closePreview,
      closeSlideshow,
      focusRowActionsButtonByNoteId,
      focusRowCheckboxByNoteId,
      handleBulkDelete,
      handleCopyNoteDetails,
      handleDeleteNote,
      hideThumbPreview,
      jumpPreview,
      jumpToPreview,
      landFocusAfterDelete,
      movePreview,
      moveRowFocus,
      navigateToTableRoute,
      openPreview,
      openSlideshow,
      pageTable,
      pendingSlideshowLandingRef,
      setThumbPreviewState,
      showThumbPreview,
      slideshowFilterConditions,
      slideshowIndex,
      slideshowNotes,
      slideshowOpen,
      slideshowRoute,
      slideshowRouteActive,
      thumbPreviewElementMapRef,
      thumbPreviewState,
    };
  };

export default useNotesTablePreviewInteractions;
