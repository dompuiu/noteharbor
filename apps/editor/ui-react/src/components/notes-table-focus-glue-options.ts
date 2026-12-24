import type NotesTableProperties from "./notes-table.types";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableInteractions from "./notes-table-interactions-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";
import type useTableFocusGlue from "../lib/use-table-focus-glue";

interface FocusGlueModels {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly interactions: Readonly<ReturnType<typeof useNotesTableInteractions>>;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

type FocusGlueOptions = Parameters<typeof useTableFocusGlue>[0];

type FocusGlueDataProperties = Pick<
  FocusGlueOptions,
  | "conditions"
  | "deferredAnchorFocusRef"
  | "deferredRowFocusNoteIdRef"
  | "editorCloseFocusRef"
  | "escapeResumeNoteIdRef"
  | "focusRestoreNoteIdRef"
  | "lastRowFocusNoteIdRef"
  | "loading"
  | "notesCollectionIdRef"
  | "pendingHighlightNoteIdsRef"
  | "sortDirection"
  | "sortKey"
  | "tableFocusAnchorRef"
>;
type FocusGlueControlProperties = Pick<
  FocusGlueOptions,
  | "allVisibleSelected"
  | "clearRowCursor"
  | "cursor"
  | "focusRowByNoteId"
  | "focusTableAnchor"
  | "orderedNotes"
  | "resetColumnScroll"
  | "rowVirtualizer"
>;
type FocusGlueInteractionProperties = Pick<
  FocusGlueOptions,
  | "collectionId"
  | "editorOverlayOpen"
  | "pendingSlideshowLandingRef"
  | "rowsPending"
  | "selectAllRef"
  | "selectionTabArmedRef"
  | "slideshowRouteActive"
  | "someVisibleSelected"
  | "tableScrollRef"
>;

const buildFocusGlueDataProperties = function buildFocusGlueDataProperties(
    models: FocusGlueModels,
  ): FocusGlueDataProperties {
    const { data } = models;
    return {
      conditions: data.conditions,
      deferredAnchorFocusRef: data.deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      editorCloseFocusRef: data.editorCloseFocusRef,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
      lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
      loading: data.loading,
      notesCollectionIdRef: data.notesCollectionIdRef,
      pendingHighlightNoteIdsRef: data.pendingHighlightNoteIdsRef,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
    };
  },
  buildFocusGlueControlProperties = function buildFocusGlueControlProperties(
    models: FocusGlueModels,
  ): FocusGlueControlProperties {
    const { controller, interactions, ui } = models;
    return {
      allVisibleSelected: ui.allVisibleSelected,
      clearRowCursor: interactions.clearRowCursor,
      cursor: controller.cursor,
      focusRowByNoteId: controller.focusRowByNoteId,
      focusTableAnchor: ui.focusTableAnchor,
      orderedNotes: ui.orderedNotes,
      resetColumnScroll: controller.resetColumnScroll,
      rowVirtualizer: controller.rowVirtualizer,
    };
  },
  buildFocusGlueInteractionProperties =
    function buildFocusGlueInteractionProperties(
      properties: Readonly<Pick<NotesTableProperties, "collectionId">>,
      models: FocusGlueModels,
    ): FocusGlueInteractionProperties {
      const { controller, interactions, ui } = models;
      return {
        collectionId: properties.collectionId,
        editorOverlayOpen: interactions.editorOverlayOpen,
        pendingSlideshowLandingRef: interactions.pendingSlideshowLandingRef,
        rowsPending: ui.rowsPending,
        selectAllRef: ui.selectAllRef,
        selectionTabArmedRef: ui.selectionTabArmedRef,
        slideshowRouteActive: interactions.slideshowRouteActive,
        someVisibleSelected: ui.someVisibleSelected,
        tableScrollRef: controller.tableScrollRef,
      };
    },
  buildFocusGlueOptions = function buildFocusGlueOptions(
    properties: Readonly<Pick<NotesTableProperties, "collectionId">>,
    models: FocusGlueModels,
  ): FocusGlueOptions {
    return {
      ...buildFocusGlueControlProperties(models),
      ...buildFocusGlueDataProperties(models),
      ...buildFocusGlueInteractionProperties(properties, models),
    };
  },
  notesTableFocusGlueOptionsModule = {
    buildFocusGlueOptions,
  };

export default notesTableFocusGlueOptionsModule;
