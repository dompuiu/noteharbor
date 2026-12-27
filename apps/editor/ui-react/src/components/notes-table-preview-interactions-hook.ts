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
  | "thumbPreviewRef"
  | "thumbPreviewState"
>;

type SlideshowOptions = Parameters<typeof useTableSlideshow>[0];
type SlideshowDataOptions = Pick<
  SlideshowOptions,
  | "collectionId"
  | "conditions"
  | "currentRoute"
  | "loading"
  | "notes"
  | "orderedNotes"
  | "pathname"
  | "sortDirection"
  | "sortKey"
>;
type SlideshowNavigationOptions = Pick<
  SlideshowOptions,
  "focusRestoreNoteIdRef" | "navigate" | "resetColumnScroll" | "setActiveNoteId"
>;
type DeletionDataOptions = Pick<
  Parameters<typeof useTableNoteDeletion>[0],
  | "collectionId"
  | "deferredRowFocusNoteIdRef"
  | "loadNotes"
  | "notes"
  | "orderedNotes"
  | "requestConfirmation"
  | "selectedIdSet"
  | "selectedIds"
  | "setActionError"
  | "setNotes"
  | "setSelectedIds"
>;
type DeletionCommandOptions = Pick<
  Parameters<typeof useTableNoteDeletion>[0],
  "landFocusAfterDelete" | "pendingSlideshowLandingRef" | "slideshowNotes"
>;
type CommandOptions = Parameters<typeof useTableCommands>[0];
type DeletionOptions = Parameters<typeof useTableNoteDeletion>[0];

const createNavigateHandler = function createNavigateHandler(
    data: PreviewInteractionsOptions["data"],
  ): SlideshowOptions["navigate"] {
    return function handleNavigate(url, options): void {
      void data.navigate(url, options);
    };
  },
  buildSlideshowDataOptions = function buildSlideshowDataOptions(
    options: PreviewInteractionsOptions,
  ): SlideshowDataOptions {
    const { collectionId, data, ui } = options;
    return {
      collectionId,
      conditions: data.conditions,
      currentRoute: data.currentRoute,
      loading: data.loading,
      notes: data.notes,
      orderedNotes: ui.orderedNotes,
      pathname: data.location.pathname,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
    };
  },
  buildSlideshowNavigationOptions = function buildSlideshowNavigationOptions(
    options: PreviewInteractionsOptions,
  ): SlideshowNavigationOptions {
    const { controller, data } = options;
    return {
      focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
      navigate: createNavigateHandler(data),
      resetColumnScroll: controller.resetColumnScroll,
      setActiveNoteId: controller.setActiveNoteId,
    };
  },
  buildSlideshowOptions = function buildSlideshowOptions(
    options: PreviewInteractionsOptions,
  ): SlideshowOptions {
    return {
      ...buildSlideshowDataOptions(options),
      ...buildSlideshowNavigationOptions(options),
    };
  },
  createMoveCursorFocusHandler = function createMoveCursorFocusHandler(
    controller: PreviewInteractionsOptions["controller"],
  ): CommandOptions["moveCursorFocus"] {
    return function handleMoveCursorFocus(offset, moveOptions): void {
      controller.moveCursorFocus(offset, moveOptions);
    };
  },
  createPageCursorHandler = function createPageCursorHandler(
    controller: PreviewInteractionsOptions["controller"],
  ): CommandOptions["pageCursor"] {
    return function handlePageCursor(direction, pageOptions): void {
      controller.pageCursor(direction, pageOptions);
    };
  },
  buildCommandsOptions = function buildCommandsOptions(
    options: PreviewInteractionsOptions,
  ): CommandOptions {
    const { controller, data, ui } = options;
    return {
      activeNoteId: controller.activeNoteId,
      cursor: controller.cursor,
      deferredAnchorFocusRef: data.deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      filterBarRef: data.filterBarRef,
      focusTableAnchor: ui.focusTableAnchor,
      moveCursorFocus: createMoveCursorFocusHandler(controller),
      orderedNotes: ui.orderedNotes,
      pageCursor: createPageCursorHandler(controller),
      selectedIdsRef: ui.selectedIdsRef,
    };
  },
  buildDeletionDataOptions = function buildDeletionDataOptions(
    options: PreviewInteractionsOptions,
  ): DeletionDataOptions {
    const { collectionId, data, ui } = options;
    return {
      collectionId,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      loadNotes: data.loadNotes,
      notes: data.notes,
      orderedNotes: ui.orderedNotes,
      requestConfirmation: ui.requestConfirmation,
      selectedIdSet: ui.selectedIdSet,
      selectedIds: ui.selectedIds,
      setActionError: data.setActionError,
      setNotes: data.setNotes,
      setSelectedIds: ui.setSelectedIds,
    };
  },
  buildDeletionCommandOptions = function buildDeletionCommandOptions(
    slideshow: ReturnType<typeof useTableSlideshow>,
    commands: ReturnType<typeof useTableCommands>,
  ): DeletionCommandOptions {
    return {
      landFocusAfterDelete: commands.landFocusAfterDelete,
      pendingSlideshowLandingRef: slideshow.pendingSlideshowLandingRef,
      slideshowNotes: slideshow.slideshowNotes,
    };
  },
  buildDeletionOptions = function buildDeletionOptions(
    options: PreviewInteractionsOptions,
    slideshow: ReturnType<typeof useTableSlideshow>,
    commands: ReturnType<typeof useTableCommands>,
  ): DeletionOptions {
    return {
      ...buildDeletionCommandOptions(slideshow, commands),
      ...buildDeletionDataOptions(options),
    };
  },
  useNotesTablePreviewInteractions = function useNotesTablePreviewInteractions(
    options: PreviewInteractionsOptions,
  ): PreviewInteractionsResult {
    const thumbPreview = useThumbPreview({
        tableScrollRef: options.controller.tableScrollRef,
      }),
      slideshow = useTableSlideshow(buildSlideshowOptions(options)),
      commands = useTableCommands(buildCommandsOptions(options)),
      noteDeletion = useTableNoteDeletion(
        buildDeletionOptions(options, slideshow, commands),
      );
    return { ...commands, ...noteDeletion, ...slideshow, ...thumbPreview };
  };

export default useNotesTablePreviewInteractions;
