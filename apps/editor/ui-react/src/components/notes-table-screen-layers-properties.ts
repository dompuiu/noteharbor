import type { ComponentProps } from "react";
import type NotesTableLayers from "./notes-table-layers";
import type NotesTableScreenProperties from "./notes-table-screen.types";
import notesTableResolversModule from "./notes-table-resolvers";

type LayersProperties = ComponentProps<typeof NotesTableLayers>;

type LayersSlideshowProperties = Pick<
  LayersProperties,
  | "collection"
  | "collectionId"
  | "confirmDialog"
  | "filterConditions"
  | "frontThumb"
  | "notes"
  | "shortcutsDisabled"
  | "slideshowIndex"
  | "slideshowOpen"
  | "thumbPreview"
  | "thumbPreviewRef"
>;
type LayersEditorProperties = Pick<
  LayersProperties,
  | "currentEditingNotePosition"
  | "currentPreviewKind"
  | "editingNoteId"
  | "editorOverlayOpen"
  | "editorOverlayRef"
  | "nextEditingNoteId"
  | "previousEditingNoteId"
  | "totalNotesInEditorList"
>;
type LayersPlaybackProperties = Pick<
  LayersProperties,
  | "changeSlideshowIndex"
  | "closePreview"
  | "closeSlideshow"
  | "createPositionMode"
  | "createPositionReferenceId"
>;
type LayersEditingHandlerProperties = Pick<
  LayersProperties,
  | "handleAddBeforeEditingNote"
  | "handleDeleteEditingNote"
  | "handleEditorDirtyChange"
  | "handleEditorImagePreviewChange"
  | "handleSaveEditedNote"
  | "jumpPreview"
  | "jumpToPreview"
  | "movePreview"
>;
type LayersCallbackProperties = Pick<
  LayersProperties,
  | "onAdd"
  | "onCancelEditor"
  | "onCopyError"
  | "onEdit"
  | "onEditorReady"
  | "onJumpEditor"
  | "onNavigateNext"
  | "onNavigatePrevious"
  | "onOpenPreview"
  | "onThumbPreviewError"
>;

const { resolveFrontThumb } = notesTableResolversModule,
  resolveLayersFrontThumb = function resolveLayersFrontThumb(
    properties: Readonly<NotesTableScreenProperties>,
  ): string | undefined {
    const { interactions, controller } = properties;
    return resolveFrontThumb(
      interactions.thumbPreviewState,
      controller.rowModelsByNoteId,
    );
  },
  createCancelEditorHandler = function createCancelEditorHandler(
    properties: Readonly<NotesTableScreenProperties>,
  ): () => void {
    return function handleCancelEditor(): void {
      properties.interactions.guardEditorExit(() => {
        properties.interactions.closeEditorRef.current?.();
      });
    };
  },
  createNavigateNextHandler = function createNavigateNextHandler(
    properties: Readonly<NotesTableScreenProperties>,
  ): () => void {
    return function handleNavigateNext(): void {
      properties.interactions.guardEditorExit(() => {
        properties.interactions.navigateToAdjacentEdit(
          properties.interactions.nextEditingNoteId,
        );
      });
    };
  },
  createNavigatePreviousHandler = function createNavigatePreviousHandler(
    properties: Readonly<NotesTableScreenProperties>,
  ): () => void {
    return function handleNavigatePrevious(): void {
      properties.interactions.guardEditorExit(() => {
        properties.interactions.navigateToAdjacentEdit(
          properties.interactions.previousEditingNoteId,
        );
      });
    };
  },
  createThumbPreviewErrorHandler = function createThumbPreviewErrorHandler(
    properties: Readonly<NotesTableScreenProperties>,
  ): () => void {
    return function handleThumbPreviewError(): void {
      properties.interactions.setThumbPreviewState(undefined);
    };
  },
  buildLayersSlideshowProperties = function buildLayersSlideshowProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): LayersSlideshowProperties {
    const { interactions, ui } = properties;
    return {
      collection: properties.collection,
      collectionId: properties.collectionId,
      confirmDialog: ui.confirmDialog,
      filterConditions: interactions.slideshowFilterConditions,
      frontThumb: resolveLayersFrontThumb(properties),
      notes: interactions.slideshowNotes,
      shortcutsDisabled: ui.confirmOpen,
      slideshowIndex: interactions.slideshowIndex,
      slideshowOpen: interactions.slideshowOpen,
      thumbPreview: interactions.thumbPreviewState,
      thumbPreviewRef: interactions.thumbPreviewRef,
    };
  },
  buildLayersEditorProperties = function buildLayersEditorProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): LayersEditorProperties {
    const { data, interactions } = properties;
    return {
      currentEditingNotePosition: interactions.currentEditingNotePosition,
      currentPreviewKind: data.currentRoute.previewKind,
      editingNoteId: interactions.editingNoteId,
      editorOverlayOpen: interactions.editorOverlayOpen,
      editorOverlayRef: data.editorOverlayRef,
      nextEditingNoteId: interactions.nextEditingNoteId,
      previousEditingNoteId: interactions.previousEditingNoteId,
      totalNotesInEditorList: interactions.totalNotesInEditorList,
    };
  },
  buildLayersPlaybackProperties = function buildLayersPlaybackProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): LayersPlaybackProperties {
    const { interactions } = properties;
    return {
      changeSlideshowIndex: interactions.changeSlideshowIndex,
      closePreview: interactions.closePreview,
      closeSlideshow: interactions.closeSlideshow,
      createPositionMode: interactions.createPositionMode,
      createPositionReferenceId: interactions.createPositionReferenceId,
    };
  },
  buildLayersEditingHandlerProperties =
    function buildLayersEditingHandlerProperties(
      properties: Readonly<NotesTableScreenProperties>,
    ): LayersEditingHandlerProperties {
      const { interactions } = properties;
      return {
        handleAddBeforeEditingNote: interactions.handleAddBeforeEditingNote,
        handleDeleteEditingNote: interactions.handleDeleteEditingNote,
        handleEditorDirtyChange: interactions.handleEditorDirtyChange,
        handleEditorImagePreviewChange:
          interactions.handleEditorImagePreviewChange,
        handleSaveEditedNote: interactions.handleSaveEditedNote,
        jumpPreview: interactions.jumpPreview,
        jumpToPreview: interactions.jumpToPreview,
        movePreview: interactions.movePreview,
      };
    },
  buildLayersCallbackProperties = function buildLayersCallbackProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): LayersCallbackProperties {
    const { interactions } = properties;
    return {
      onAdd: interactions.openCreateNoteOverSlideshow,
      onCancelEditor: createCancelEditorHandler(properties),
      onCopyError: properties.data.setActionError,
      onEdit: interactions.openEditor,
      onEditorReady: interactions.resetEditorOverlayScroll,
      onJumpEditor: interactions.jumpEditorToPosition,
      onNavigateNext: createNavigateNextHandler(properties),
      onNavigatePrevious: createNavigatePreviousHandler(properties),
      onOpenPreview: interactions.openPreview,
      onThumbPreviewError: createThumbPreviewErrorHandler(properties),
    };
  },
  buildLayersProperties = function buildLayersProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): LayersProperties {
    return {
      ...buildLayersCallbackProperties(properties),
      ...buildLayersEditorProperties(properties),
      ...buildLayersEditingHandlerProperties(properties),
      ...buildLayersPlaybackProperties(properties),
      ...buildLayersSlideshowProperties(properties),
    };
  },
  notesTableScreenLayersPropertiesModule = {
    buildLayersProperties,
  };

export default notesTableScreenLayersPropertiesModule;
