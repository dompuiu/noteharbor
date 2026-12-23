import type { ComponentProps } from "react";
import type NotesTableBody from "./notes-table-body";
import type NotesTableScreenProperties from "./notes-table-screen.types";

type BodyProperties = ComponentProps<typeof NotesTableBody>;

const headingModelFor = function headingModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): BodyProperties["heading"] {
    const {
        canSaveCollectionEdit = false,
        collection,
        collectionEditDialog,
        collectionEditError = "",
        collectionEditFieldRef,
        collectionEditName = "",
        deletingCollectionEdit = false,
        draftCollectionError = "",
        draftCollectionName = "",
        isCollectionEditing = false,
        isNewCollection = false,
        loadingCollections,
        onCancelCollectionEdit,
        onCancelNewCollection,
        onCollectionEditNameBlur,
        onCollectionEditNameChange,
        onCollectionEditNameKeyDown,
        onDeleteCollection,
        onDeleteCollectionEdit,
        onNewCollectionNameChange,
        onRenameCollection,
        onSaveCollectionEdit,
        savingCollectionEdit = false,
        savingNewCollection = false,
      } = properties,
      {
        cancelCollectionRename,
        collectionActionError,
        collectionNameFieldRef,
        collectionRenameDraft,
        collectionRenameErrorId,
        collectionRenameFieldRef,
        collectionTitleButtonRef,
        handleCollectionRenameKeyDown,
        handleDeleteCollectionAction,
        handleNewCollectionNameKeyDown,
        handleNewCollectionSubmit,
        renamingCollection,
        savingCollectionRename,
        setCollectionActionError,
        setCollectionRenameDraft,
        showingNewCollectionForm,
        startCollectionRename,
        submitCollectionRename,
      } = properties.ui;

    return {
      canSaveCollectionEdit,
      cancelCollectionRename,
      collection,
      collectionActionError,
      collectionEditDialog,
      collectionEditError,
      collectionEditFieldRef,
      collectionEditName,
      collectionNameFieldRef,
      collectionRenameDraft,
      collectionRenameErrorId,
      collectionRenameFieldRef,
      collectionTitleButtonRef,
      deletingCollectionEdit,
      draftCollectionError,
      draftCollectionName,
      handleCollectionRenameKeyDown,
      handleDeleteCollectionAction,
      handleNewCollectionNameKeyDown,
      handleNewCollectionSubmit,
      isCollectionEditing,
      isNewCollection,
      loadingCollections,
      onCancelCollectionEdit,
      onCancelNewCollection,
      onCollectionEditNameBlur,
      onCollectionEditNameChange,
      onCollectionEditNameKeyDown,
      onDeleteCollection,
      onDeleteCollectionEdit,
      onNewCollectionNameChange,
      onRenameCollection,
      onSaveCollectionEdit,
      renamingCollection,
      savingCollectionEdit,
      savingCollectionRename,
      savingNewCollection,
      setCollectionActionError,
      setCollectionRenameDraft,
      showingNewCollectionForm,
      startCollectionRename,
      submitCollectionRename: (event): void => {
        void submitCollectionRename(event);
      },
    };
  },
  containerModelFor = function containerModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): BodyProperties["container"] {
    const { data, interactions, ui } = properties,
      isCollectionEditing = properties.isCollectionEditing ?? false,
      isNewCollection = properties.isNewCollection ?? false;

    return {
      hasActiveFilters: data.hasActiveFilters,
      isCollectionEditing,
      isNewCollection,
      loadError: data.loadError,
      loading: data.loading,
      loadingCollections: properties.loadingCollections,
      noCollections: ui.noCollections,
      notes: data.notes,
      notesCount: data.notes.length,
      onClearFilters: data.clearAllFilters,
      onCreateNote: interactions.openCreateNote,
      onRetryLoad: data.retryNotesLoad,
    };
  },
  bulkModelFor = function bulkModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): BodyProperties["bulk"] {
    const { data, interactions, rowState, ui } = properties;

    return {
      barRef: data.bulkBarRef,
      canMove: ui.canMoveNotes,
      canMoveSelectionDown: rowState.selectionReorderRun?.canMoveDown ?? false,
      canMoveSelectionUp: rowState.selectionReorderRun?.canMoveUp ?? false,
      canReorder: ui.reorderRail,
      onClear: ui.clearSelection,
      onDelete: interactions.handleBulkDelete,
      onLeaveBackward: (): void => {
        Reflect.set(ui.selectionTabArmedRef, "current", false);
        interactions.focusRowActionsButtonByNoteId(
          interactions.bulkBarExitNoteId(),
        );
      },
      onLeaveForward: (): void => {
        Reflect.set(ui.selectionTabArmedRef, "current", false);
        interactions.focusRowCheckboxByNoteId(interactions.bulkBarExitNoteId());
      },
      onMove: interactions.openMoveForSelection,
      onMoveSelectionDown: (): void => {
        interactions.handleSelectionReorder(1);
      },
      onMoveSelectionUp: (): void => {
        interactions.handleSelectionReorder(-1);
      },
      onOwnership: interactions.toggleOwnershipPanel,
      onTags: interactions.toggleTagsPanel,
      ownershipOpen: interactions.ownershipOpen,
      ownershipSaving: interactions.ownershipSaving,
      reorderLoading: interactions.reorderLoading,
      selectedCount: ui.selectedIds.length,
      selectionContiguous: rowState.selectionReorderRun !== undefined,
      tagsOpen: interactions.tagsOpen,
      tagsSaving: interactions.tagsSaving,
    };
  },
  panelsModelFor = function panelsModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): BodyProperties["panels"] {
    const { data, interactions, ui } = properties;

    return {
      bulkBarRef: data.bulkBarRef,
      onApplyOwnership: interactions.applyOwnership,
      onApplyTags: interactions.applyTags,
      onClearAllTags: interactions.handleClearAllTags,
      onCloseOwnership: interactions.closeOwnershipPanel,
      onCloseTags: interactions.closeTagsPanel,
      ownershipButtonRef: interactions.bulkOwnershipButtonRef,
      ownershipError: interactions.ownershipError,
      ownershipOpen: interactions.ownershipOpen,
      ownershipSaving: interactions.ownershipSaving,
      selectedNotes: ui.selectedNotes,
      tagVocabulary: interactions.tagVocabulary,
      tagVocabularyError: interactions.tagVocabularyError,
      tagVocabularyLoading: interactions.tagVocabularyLoading,
      tagsButtonRef: interactions.bulkTagsButtonRef,
      tagsError: interactions.tagsError,
      tagsOpen: interactions.tagsOpen,
      tagsSaving: interactions.tagsSaving,
    };
  },
  notesTableScreenModelsModule = {
    bulkModelFor,
    containerModelFor,
    headingModelFor,
    panelsModelFor,
  };

export default notesTableScreenModelsModule;
