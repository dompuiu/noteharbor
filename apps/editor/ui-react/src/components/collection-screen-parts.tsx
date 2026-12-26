"use no memo";

import type { ComponentProps, JSX } from "react";
import { Link } from "react-router-dom";
import NotesTable from "./notes-table";
import TablePerformanceBoundary from "./table-performance-boundary";
import collectionScreenModelModule from "./collection-screen-model";
import routesModule from "../lib/routes";

type CollectionScreenModel = ReturnType<
  typeof collectionScreenModelModule.useCollectionScreenModel
>;
type NotesTableProperties = ComponentProps<typeof NotesTable>;
type NotesTableViewProperties = Pick<
  NotesTableProperties,
  | "collection"
  | "collectionId"
  | "collections"
  | "collectionsError"
  | "loadingCollections"
  | "onNoteCountChange"
>;
type NewCollectionTableProperties = Pick<
  NotesTableProperties,
  | "collection"
  | "collectionId"
  | "collections"
  | "collectionsError"
  | "draftCollectionError"
  | "draftCollectionName"
  | "isNewCollection"
  | "loadingCollections"
  | "onCancelNewCollection"
  | "onNewCollectionNameChange"
  | "onNoteCountChange"
  | "onSaveNewCollection"
  | "savingNewCollection"
>;
type EditCollectionStateProperties = Pick<
  NotesTableProperties,
  | "canSaveCollectionEdit"
  | "collection"
  | "collectionEditDialog"
  | "collectionEditError"
  | "collectionEditFieldRef"
  | "collectionEditName"
  | "collectionId"
  | "collections"
  | "collectionsError"
>;
type EditCollectionHandlerProperties = Pick<
  NotesTableProperties,
  | "deletingCollectionEdit"
  | "isCollectionEditing"
  | "loadingCollections"
  | "onCancelCollectionEdit"
  | "onCollectionEditNameBlur"
  | "onCollectionEditNameChange"
  | "onCollectionEditNameKeyDown"
  | "onDeleteCollectionEdit"
  | "onNoteCountChange"
  | "onSaveCollectionEdit"
  | "savingCollectionEdit"
>;
type ViewCollectionTableProperties = NotesTableViewProperties &
  Pick<NotesTableProperties, "onDeleteCollection" | "onRenameCollection">;

interface CollectionScreenProperties {
  readonly mode: "view" | "edit";
}

interface TableContentProperties {
  readonly model: CollectionScreenModel;
}

const { DEFAULT_DESTINATION } = routesModule,
  // The table is the expensive part of this screen, so the opt-in dev readout
  // Wraps it here rather than inside NotesTable. With the flag off the boundary
  // Hands the table through untouched.
  TableWithPerformanceReadout = function TableWithPerformanceReadout(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <TablePerformanceBoundary>
        <NotesTable {...properties} />
      </TablePerformanceBoundary>
    );
  },
  CollectionNotFoundActions =
    function CollectionNotFoundActions(): JSX.Element {
      return (
        <div className="showcase-empty-actions">
          <Link className="button" to={DEFAULT_DESTINATION}>
            View collections
          </Link>
        </div>
      );
    },
  CollectionNotFoundPanel = function CollectionNotFoundPanel(): JSX.Element {
    return (
      <div className="panel">
        <div className="showcase-empty-box">
          <p className="showcase-empty-title">Collection not found.</p>
          <p className="showcase-empty-text muted">
            This collection no longer exists.
          </p>
          <CollectionNotFoundActions />
        </div>
      </div>
    );
  },
  buildViewCollectionTableProperties =
    function buildViewCollectionTableProperties(
      model: CollectionScreenModel,
    ): ViewCollectionTableProperties {
      const { collectionsApi, editing } = model;
      return {
        collection: model.collection,
        collectionId: model.collectionId,
        collections: collectionsApi.collections,
        collectionsError: collectionsApi.collectionsError,
        loadingCollections: collectionsApi.loadingCollections,
        onDeleteCollection: editing.handleInlineDelete,
        onNoteCountChange: collectionsApi.setCollectionNoteCount,
        onRenameCollection: editing.handleInlineRename,
      };
    },
  buildNewCollectionTableProperties =
    function buildNewCollectionTableProperties(
      model: CollectionScreenModel,
    ): NewCollectionTableProperties {
      const { collectionsApi, editing } = model;
      return {
        collection: undefined,
        collectionId: undefined,
        collections: collectionsApi.collections,
        collectionsError: collectionsApi.collectionsError,
        draftCollectionError: editing.nameError || editing.saveError,
        draftCollectionName: editing.nameDraft,
        isNewCollection: true,
        loadingCollections: collectionsApi.loadingCollections,
        onCancelNewCollection: editing.handleCancel,
        onNewCollectionNameChange: editing.changeNewCollectionName,
        onNoteCountChange: collectionsApi.setCollectionNoteCount,
        onSaveNewCollection: editing.handleSave,
        savingNewCollection: editing.saving,
      };
    },
  createDeleteHandler = function createDeleteHandler(
    handleDelete: () => Promise<void>,
  ): () => void {
    return function handleDeleteCollectionEdit(): void {
      void handleDelete();
    };
  },
  buildEditCollectionStateProperties =
    function buildEditCollectionStateProperties(
      model: CollectionScreenModel,
    ): EditCollectionStateProperties {
      const { collectionsApi, dialog, editing } = model;
      return {
        canSaveCollectionEdit: editing.dirty,
        collection: model.collection,
        collectionEditDialog: dialog,
        collectionEditError: editing.nameError || editing.saveError,
        collectionEditFieldRef: editing.nameFieldRef,
        collectionEditName: editing.nameDraft,
        collectionId: model.collectionId,
        collections: collectionsApi.collections,
        collectionsError: collectionsApi.collectionsError,
      };
    },
  buildEditCollectionHandlerProperties =
    function buildEditCollectionHandlerProperties(
      model: CollectionScreenModel,
    ): EditCollectionHandlerProperties {
      const { collectionsApi, editing } = model;
      return {
        deletingCollectionEdit: editing.deleting,
        isCollectionEditing: true,
        loadingCollections: collectionsApi.loadingCollections,
        onCancelCollectionEdit: editing.handleCancel,
        onCollectionEditNameBlur: editing.commitName,
        onCollectionEditNameChange: editing.changeName,
        onCollectionEditNameKeyDown: editing.handleNameKeyDown,
        onDeleteCollectionEdit: createDeleteHandler(editing.handleDelete),
        onNoteCountChange: collectionsApi.setCollectionNoteCount,
        onSaveCollectionEdit: editing.handleSave,
        savingCollectionEdit: editing.saving,
      };
    },
  NotFoundSection = function NotFoundSection({
    variant,
  }: {
    readonly variant: "edit" | "view";
  }): JSX.Element {
    return (
      <section
        className={`screen-stack showcase-screen collection-screen collection-screen--${variant}`}
      >
        <CollectionNotFoundPanel />
      </section>
    );
  },
  NewCollectionContent = function NewCollectionContent(
    properties: TableContentProperties,
  ): JSX.Element {
    return (
      <section className="screen-stack showcase-screen collection-screen collection-screen--edit">
        <TableWithPerformanceReadout
          {...buildNewCollectionTableProperties(properties.model)}
        />
      </section>
    );
  },
  ViewCollectionContent = function ViewCollectionContent(
    properties: TableContentProperties,
  ): JSX.Element {
    if (properties.model.notFound) {
      return <NotFoundSection variant="view" />;
    }
    return (
      <section className="screen-stack showcase-screen collection-screen collection-screen--view">
        <TableWithPerformanceReadout
          {...buildViewCollectionTableProperties(properties.model)}
        />
      </section>
    );
  },
  EditableCollectionTable = function EditableCollectionTable(
    properties: TableContentProperties,
  ): JSX.Element {
    const tableProperties = {
      ...buildEditCollectionStateProperties(properties.model),
      ...buildEditCollectionHandlerProperties(properties.model),
    };
    return <TableWithPerformanceReadout {...tableProperties} />;
  },
  EditCollectionContent = function EditCollectionContent(
    properties: TableContentProperties,
  ): JSX.Element {
    if (properties.model.notFound) {
      return <NotFoundSection variant="edit" />;
    }
    return (
      <section className="screen-stack showcase-screen collection-screen collection-screen--edit">
        <EditableCollectionTable model={properties.model} />
      </section>
    );
  },
  CollectionScreen = function CollectionScreen({
    mode,
  }: CollectionScreenProperties): JSX.Element {
    const model = collectionScreenModelModule.useCollectionScreenModel(mode);
    if (model.isNew) {
      return <NewCollectionContent model={model} />;
    }
    if (!model.isEditMode) {
      return <ViewCollectionContent model={model} />;
    }
    return <EditCollectionContent model={model} />;
  },
  collectionScreenPartsModule = {
    CollectionScreen,
  };

export default collectionScreenPartsModule;
