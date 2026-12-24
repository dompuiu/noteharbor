import type { ComponentProps } from "react";
import type NotesTableBody from "./notes-table-body";
import type NotesTableScreenProperties from "./notes-table-screen.types";

type BodyProperties = ComponentProps<typeof NotesTableBody>;
type ContainerProperties = BodyProperties["container"];
type BulkProperties = BodyProperties["bulk"];
type PanelsProperties = BodyProperties["panels"];

type ContainerStatusProperties = Pick<
  ContainerProperties,
  | "hasActiveFilters"
  | "isCollectionEditing"
  | "isNewCollection"
  | "loadError"
  | "loading"
  | "loadingCollections"
  | "noCollections"
>;
type ContainerContentProperties = Pick<
  ContainerProperties,
  "notes" | "notesCount" | "onClearFilters" | "onCreateNote" | "onRetryLoad"
>;
type BulkStateProperties = Pick<
  BulkProperties,
  | "barRef"
  | "canMove"
  | "canReorder"
  | "ownershipOpen"
  | "ownershipSaving"
  | "reorderLoading"
  | "selectedCount"
  | "selectionContiguous"
  | "tagsOpen"
  | "tagsSaving"
>;
type BulkHandlerProperties = Pick<
  BulkProperties,
  | "canMoveSelectionDown"
  | "canMoveSelectionUp"
  | "onClear"
  | "onDelete"
  | "onLeaveBackward"
  | "onLeaveForward"
  | "onMove"
  | "onMoveSelectionDown"
  | "onMoveSelectionUp"
  | "onOwnership"
  | "onTags"
>;
type PanelsBaseProperties = Pick<
  PanelsProperties,
  "bulkBarRef" | "selectedNotes"
>;
type OwnershipModelProperties = Pick<
  PanelsProperties,
  | "onApplyOwnership"
  | "onCloseOwnership"
  | "ownershipButtonRef"
  | "ownershipError"
  | "ownershipOpen"
  | "ownershipSaving"
>;
type TagsModelProperties = Pick<
  PanelsProperties,
  | "onApplyTags"
  | "onClearAllTags"
  | "onCloseTags"
  | "tagVocabulary"
  | "tagVocabularyError"
  | "tagVocabularyLoading"
  | "tagsButtonRef"
  | "tagsError"
  | "tagsOpen"
  | "tagsSaving"
>;

const buildContainerStatusProperties = function buildContainerStatusProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): ContainerStatusProperties {
    return {
      hasActiveFilters: properties.data.hasActiveFilters,
      isCollectionEditing: properties.isCollectionEditing ?? false,
      isNewCollection: properties.isNewCollection ?? false,
      loadError: properties.data.loadError,
      loading: properties.data.loading,
      loadingCollections: properties.loadingCollections,
      noCollections: properties.ui.noCollections,
    };
  },
  buildContainerContentProperties = function buildContainerContentProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): ContainerContentProperties {
    return {
      notes: properties.data.notes,
      notesCount: properties.data.notes.length,
      onClearFilters: properties.data.clearAllFilters,
      onCreateNote: properties.interactions.openCreateNote,
      onRetryLoad: properties.data.retryNotesLoad,
    };
  },
  containerModelFor = function containerModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): ContainerProperties {
    return {
      ...buildContainerContentProperties(properties),
      ...buildContainerStatusProperties(properties),
    };
  },
  createBulkLeaveBackwardHandler = function createBulkLeaveBackwardHandler(
    properties: Readonly<NotesTableScreenProperties>,
  ): () => void {
    return function handleLeaveBackward(): void {
      const { interactions, ui } = properties;
      Reflect.set(ui.selectionTabArmedRef, "current", false);
      interactions.focusRowActionsButtonByNoteId(
        interactions.bulkBarExitNoteId(),
      );
    };
  },
  createBulkLeaveForwardHandler = function createBulkLeaveForwardHandler(
    properties: Readonly<NotesTableScreenProperties>,
  ): () => void {
    return function handleLeaveForward(): void {
      const { interactions, ui } = properties;
      Reflect.set(ui.selectionTabArmedRef, "current", false);
      interactions.focusRowCheckboxByNoteId(interactions.bulkBarExitNoteId());
    };
  },
  createBulkSelectionReorderHandler =
    function createBulkSelectionReorderHandler(
      properties: Readonly<NotesTableScreenProperties>,
      direction: number,
    ): () => void {
      return function handleSelectionReorder(): void {
        properties.interactions.handleSelectionReorder(direction);
      };
    },
  buildBulkHandlerProperties = function buildBulkHandlerProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): BulkHandlerProperties {
    return {
      canMoveSelectionDown:
        properties.rowState.selectionReorderRun?.canMoveDown ?? false,
      canMoveSelectionUp:
        properties.rowState.selectionReorderRun?.canMoveUp ?? false,
      onClear: properties.ui.clearSelection,
      onDelete: properties.interactions.handleBulkDelete,
      onLeaveBackward: createBulkLeaveBackwardHandler(properties),
      onLeaveForward: createBulkLeaveForwardHandler(properties),
      onMove: properties.interactions.openMoveForSelection,
      onMoveSelectionDown: createBulkSelectionReorderHandler(properties, 1),
      onMoveSelectionUp: createBulkSelectionReorderHandler(properties, -1),
      onOwnership: properties.interactions.toggleOwnershipPanel,
      onTags: properties.interactions.toggleTagsPanel,
    };
  },
  buildBulkStateProperties = function buildBulkStateProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): BulkStateProperties {
    return {
      barRef: properties.data.bulkBarRef,
      canMove: properties.ui.canMoveNotes,
      canReorder: properties.ui.reorderRail,
      ownershipOpen: properties.interactions.ownershipOpen,
      ownershipSaving: properties.interactions.ownershipSaving,
      reorderLoading: properties.interactions.reorderLoading,
      selectedCount: properties.ui.selectedIds.length,
      selectionContiguous:
        properties.rowState.selectionReorderRun !== undefined,
      tagsOpen: properties.interactions.tagsOpen,
      tagsSaving: properties.interactions.tagsSaving,
    };
  },
  bulkModelFor = function bulkModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): BulkProperties {
    return {
      ...buildBulkHandlerProperties(properties),
      ...buildBulkStateProperties(properties),
    };
  },
  buildPanelsBaseProperties = function buildPanelsBaseProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): PanelsBaseProperties {
    return {
      bulkBarRef: properties.data.bulkBarRef,
      selectedNotes: properties.ui.selectedNotes,
    };
  },
  buildOwnershipModelProperties = function buildOwnershipModelProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): OwnershipModelProperties {
    return {
      onApplyOwnership: properties.interactions.applyOwnership,
      onCloseOwnership: properties.interactions.closeOwnershipPanel,
      ownershipButtonRef: properties.interactions.bulkOwnershipButtonRef,
      ownershipError: properties.interactions.ownershipError,
      ownershipOpen: properties.interactions.ownershipOpen,
      ownershipSaving: properties.interactions.ownershipSaving,
    };
  },
  buildTagsModelProperties = function buildTagsModelProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): TagsModelProperties {
    return {
      onApplyTags: properties.interactions.applyTags,
      onClearAllTags: properties.interactions.handleClearAllTags,
      onCloseTags: properties.interactions.closeTagsPanel,
      tagVocabulary: properties.interactions.tagVocabulary,
      tagVocabularyError: properties.interactions.tagVocabularyError,
      tagVocabularyLoading: properties.interactions.tagVocabularyLoading,
      tagsButtonRef: properties.interactions.bulkTagsButtonRef,
      tagsError: properties.interactions.tagsError,
      tagsOpen: properties.interactions.tagsOpen,
      tagsSaving: properties.interactions.tagsSaving,
    };
  },
  panelsModelFor = function panelsModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): PanelsProperties {
    return {
      ...buildOwnershipModelProperties(properties),
      ...buildPanelsBaseProperties(properties),
      ...buildTagsModelProperties(properties),
    };
  },
  notesTableScreenModelPartsModule = {
    bulkModelFor,
    containerModelFor,
    panelsModelFor,
  };

export default notesTableScreenModelPartsModule;
