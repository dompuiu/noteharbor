import type { ComponentProps, JSX, Ref } from "react";
import { Link, useParams } from "react-router-dom";
import NotesTable from "./notes-table";
import TablePerformanceBoundary from "./table-performance-boundary";
import type UiTypes from "../types/ui";
import chooseLazy from "../lib/choose-lazy";
import collectionRouteNotFound from "../lib/collection-route";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import routesModule from "../lib/routes";
import toastModule from "./toast";
import useCollectionEditing from "../lib/use-collection-editing";

// The table is the expensive part of this screen, so the opt-in dev readout
// Wraps it here rather than inside NotesTable. With the flag off the boundary
// Hands the table through untouched.
const { DEFAULT_DESTINATION, NEW_COLLECTION_ID } = routesModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  TableWithPerformanceReadout = function TableWithPerformanceReadout(
    properties: ComponentProps<typeof NotesTable>,
  ): JSX.Element {
    return (
      <TablePerformanceBoundary>
        <NotesTable {...properties} />
      </TablePerformanceBoundary>
    );
  },
  // The same panel serves a bad id and a deleted collection: the id resolves to
  // No row, so there is nothing to show but the way back.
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
  // One collection, rendered in one of two modes sharing one container.
  // View mode shows the title with rename; Add note rides in the table rail.
  // Edit mode swaps the title for a text field with Cancel/Save beside it and
  // Delete in the rail. The notes table stays visible in both. The name draft,
  // Save and Delete live in useCollectionEditing; this component picks the
  // Shape that matches the route and the record.
  CollectionScreen = function CollectionScreen({
    mode,
  }: CollectionScreenProperties): JSX.Element {
    const { id } = useParams(),
      {
        collections,
        loadingCollections,
        collectionsError,
        createCollection,
        renameCollection,
        deleteCollection,
        pendingCollection,
        beginPendingCollection,
        updatePendingCollectionName,
        discardPendingCollection,
        setCollectionNoteCount,
      }: ReturnType<typeof useCollections> = useCollections(),
      // `new` is the not-yet-saved draft from `+ New collection`: no server row;
      // Save POSTs it, Cancel discards it.
      isNew = id === NEW_COLLECTION_ID,
      collectionId = Number(id),
      collection = chooseLazy(
        isNew,
        (): undefined => {},
        () =>
          collections.find((entry) => entry.id === collectionId) ?? undefined,
      ),
      isEditMode = mode === "edit",
      { confirm, dialog, isOpen: confirmOpen } = useConfirmation(),
      toastHost: Ref<UiTypes.ToastHandle> | undefined = useToastHost(),
      editing = useCollectionEditing({
        beginPendingCollection,
        collection,
        collectionId,
        collections,
        confirm,
        confirmOpen,
        createCollection,
        deleteCollection,
        discardPendingCollection,
        editMode: isEditMode,
        isNew,
        loadingCollections,
        pendingCollection,
        renameCollection,
        toastHost,
        updatePendingCollectionName,
      }),
      notFound = collectionRouteNotFound({
        collection,
        collectionId,
        collectionsError,
        isNew,
        loadingCollections,
      });

    // A not-yet-saved collection renders the same notes-table view as a saved
    // One: the title is the draft text field (focused) with its Cancel/Save pair
    // Above an empty table. Save POSTs the draft; Cancel discards it.
    if (isNew) {
      return (
        <section className="screen-stack showcase-screen collection-screen collection-screen--edit">
          <TableWithPerformanceReadout
            collection={undefined}
            collectionId={undefined}
            collections={collections}
            collectionsError={collectionsError}
            loadingCollections={loadingCollections}
            isNewCollection
            draftCollectionName={editing.nameDraft}
            onNewCollectionNameChange={editing.changeNewCollectionName}
            onSaveNewCollection={editing.handleSave}
            onCancelNewCollection={editing.handleCancel}
            savingNewCollection={editing.saving}
            draftCollectionError={editing.nameError || editing.saveError}
            onNoteCountChange={setCollectionNoteCount}
          />
        </section>
      );
    }

    // The collection view is the notes table for that collection, so
    // `/catalog/collections/:id/view` reads the notes directly. The table owns
    // The inline collection rename next to its title; the table already shows
    // The loading and error states.
    if (!isEditMode) {
      if (notFound) {
        return (
          <section className="screen-stack showcase-screen collection-screen collection-screen--view">
            <CollectionNotFoundPanel />
          </section>
        );
      }
      return (
        <section className="screen-stack showcase-screen collection-screen collection-screen--view">
          <TableWithPerformanceReadout
            collection={collection}
            collectionId={collectionId}
            collections={collections}
            collectionsError={collectionsError}
            loadingCollections={loadingCollections}
            onDeleteCollection={editing.handleInlineDelete}
            onRenameCollection={editing.handleInlineRename}
            onNoteCountChange={setCollectionNoteCount}
          />
        </section>
      );
    }

    // Edit mode is the normal table container with the title as a text field
    // Carrying Cancel/Save, with Delete in the rail in place of the view's
    // Title controls. There is no second panel: one container, same table below.
    if (notFound) {
      return (
        <section className="screen-stack showcase-screen collection-screen collection-screen--edit">
          <CollectionNotFoundPanel />
        </section>
      );
    }

    return (
      <section className="screen-stack showcase-screen collection-screen collection-screen--edit">
        <TableWithPerformanceReadout
          collection={collection}
          collectionId={collectionId}
          collections={collections}
          collectionsError={collectionsError}
          loadingCollections={loadingCollections}
          isCollectionEditing
          collectionEditName={editing.nameDraft}
          onCollectionEditNameChange={editing.changeName}
          onCollectionEditNameBlur={editing.commitName}
          onCollectionEditNameKeyDown={editing.handleNameKeyDown}
          collectionEditFieldRef={editing.nameFieldRef}
          collectionEditError={editing.nameError || editing.saveError}
          onSaveCollectionEdit={editing.handleSave}
          onCancelCollectionEdit={editing.handleCancel}
          onDeleteCollectionEdit={() => {
            void editing.handleDelete();
          }}
          savingCollectionEdit={editing.saving}
          deletingCollectionEdit={editing.deleting}
          canSaveCollectionEdit={editing.dirty}
          collectionEditDialog={dialog}
          onNoteCountChange={setCollectionNoteCount}
        />
      </section>
    );
  };

interface CollectionScreenProperties {
  readonly mode: "view" | "edit";
}

export default CollectionScreen;
