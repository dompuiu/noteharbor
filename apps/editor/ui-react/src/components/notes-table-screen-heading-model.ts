import type { ComponentProps } from "react";
import type NotesTableBody from "./notes-table-body";
import type NotesTableScreenProperties from "./notes-table-screen.types";

type BodyProperties = ComponentProps<typeof NotesTableBody>;
type HeadingProperties = BodyProperties["heading"];
type HeadingUi = NotesTableScreenProperties["ui"];

type HeadingEditFormProperties = Pick<
  HeadingProperties,
  | "canSaveCollectionEdit"
  | "collection"
  | "collectionEditDialog"
  | "collectionEditError"
  | "collectionEditFieldRef"
  | "collectionEditName"
  | "deletingCollectionEdit"
  | "draftCollectionError"
  | "draftCollectionName"
>;
type HeadingEditActionProperties = Pick<
  HeadingProperties,
  | "isCollectionEditing"
  | "isNewCollection"
  | "loadingCollections"
  | "onCancelCollectionEdit"
  | "onCancelNewCollection"
  | "onRenameCollection"
  | "onSaveCollectionEdit"
  | "savingCollectionEdit"
  | "savingNewCollection"
>;
type HeadingEditHandlerProperties = Pick<
  HeadingProperties,
  | "onCollectionEditNameBlur"
  | "onCollectionEditNameChange"
  | "onCollectionEditNameKeyDown"
  | "onDeleteCollection"
  | "onDeleteCollectionEdit"
  | "onNewCollectionNameChange"
>;
type HeadingRenameStateProperties = Pick<
  HeadingProperties,
  | "cancelCollectionRename"
  | "collectionActionError"
  | "collectionNameFieldRef"
  | "collectionRenameDraft"
  | "collectionRenameErrorId"
  | "collectionRenameFieldRef"
  | "collectionTitleButtonRef"
  | "renamingCollection"
  | "savingCollectionRename"
  | "showingNewCollectionForm"
>;
type HeadingRenameHandlerProperties = Pick<
  HeadingProperties,
  | "handleCollectionRenameKeyDown"
  | "handleDeleteCollectionAction"
  | "handleNewCollectionNameKeyDown"
  | "handleNewCollectionSubmit"
  | "setCollectionActionError"
  | "setCollectionRenameDraft"
  | "startCollectionRename"
  | "submitCollectionRename"
>;

const buildHeadingEditFormProperties = function buildHeadingEditFormProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): HeadingEditFormProperties {
    return {
      canSaveCollectionEdit: properties.canSaveCollectionEdit ?? false,
      collection: properties.collection,
      collectionEditDialog: properties.collectionEditDialog,
      collectionEditError: properties.collectionEditError ?? "",
      collectionEditFieldRef: properties.collectionEditFieldRef,
      collectionEditName: properties.collectionEditName ?? "",
      deletingCollectionEdit: properties.deletingCollectionEdit ?? false,
      draftCollectionError: properties.draftCollectionError ?? "",
      draftCollectionName: properties.draftCollectionName ?? "",
    };
  },
  buildHeadingEditActionProperties = function buildHeadingEditActionProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): HeadingEditActionProperties {
    return {
      isCollectionEditing: properties.isCollectionEditing ?? false,
      isNewCollection: properties.isNewCollection ?? false,
      loadingCollections: properties.loadingCollections,
      onCancelCollectionEdit: properties.onCancelCollectionEdit,
      onCancelNewCollection: properties.onCancelNewCollection,
      onRenameCollection: properties.onRenameCollection,
      onSaveCollectionEdit: properties.onSaveCollectionEdit,
      savingCollectionEdit: properties.savingCollectionEdit ?? false,
      savingNewCollection: properties.savingNewCollection ?? false,
    };
  },
  buildHeadingEditHandlerProperties =
    function buildHeadingEditHandlerProperties(
      properties: Readonly<NotesTableScreenProperties>,
    ): HeadingEditHandlerProperties {
      return {
        onCollectionEditNameBlur: properties.onCollectionEditNameBlur,
        onCollectionEditNameChange: properties.onCollectionEditNameChange,
        onCollectionEditNameKeyDown: properties.onCollectionEditNameKeyDown,
        onDeleteCollection: properties.onDeleteCollection,
        onDeleteCollectionEdit: properties.onDeleteCollectionEdit,
        onNewCollectionNameChange: properties.onNewCollectionNameChange,
      };
    },
  buildHeadingRenameStateProperties =
    function buildHeadingRenameStateProperties(
      ui: HeadingUi,
    ): HeadingRenameStateProperties {
      return {
        cancelCollectionRename: ui.cancelCollectionRename,
        collectionActionError: ui.collectionActionError,
        collectionNameFieldRef: ui.collectionNameFieldRef,
        collectionRenameDraft: ui.collectionRenameDraft,
        collectionRenameErrorId: ui.collectionRenameErrorId,
        collectionRenameFieldRef: ui.collectionRenameFieldRef,
        collectionTitleButtonRef: ui.collectionTitleButtonRef,
        renamingCollection: ui.renamingCollection,
        savingCollectionRename: ui.savingCollectionRename,
        showingNewCollectionForm: ui.showingNewCollectionForm,
      };
    },
  buildHeadingRenameHandlerProperties =
    function buildHeadingRenameHandlerProperties(
      ui: HeadingUi,
    ): HeadingRenameHandlerProperties {
      return {
        handleCollectionRenameKeyDown: ui.handleCollectionRenameKeyDown,
        handleDeleteCollectionAction: ui.handleDeleteCollectionAction,
        handleNewCollectionNameKeyDown: ui.handleNewCollectionNameKeyDown,
        handleNewCollectionSubmit: ui.handleNewCollectionSubmit,
        setCollectionActionError: ui.setCollectionActionError,
        setCollectionRenameDraft: ui.setCollectionRenameDraft,
        startCollectionRename: ui.startCollectionRename,
        submitCollectionRename: (event): void => {
          void ui.submitCollectionRename(event);
        },
      };
    },
  headingModelFor = function headingModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): HeadingProperties {
    const { ui } = properties;
    return {
      ...buildHeadingEditActionProperties(properties),
      ...buildHeadingEditFormProperties(properties),
      ...buildHeadingEditHandlerProperties(properties),
      ...buildHeadingRenameHandlerProperties(ui),
      ...buildHeadingRenameStateProperties(ui),
    };
  },
  notesTableScreenHeadingModelModule = {
    headingModelFor,
  };

export default notesTableScreenHeadingModelModule;
