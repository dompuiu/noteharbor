import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

type CollectionSetter = Dispatch<
  SetStateAction<readonly DomainTypes.Collection[]>
>;
type ApplyCollectionRow = (
  updatedCollection: DomainTypes.Collection | undefined,
) => void;

type DeleteCollectionHandler = (
  collectionId: number,
) => Promise<{ nextCollectionId: number | undefined }>;
type RenameCollectionHandler = (
  collectionId: number,
  name: string,
) => Promise<DomainTypes.Collection>;
type ReorderCollectionsHandler = (
  ids: readonly number[],
) => Promise<readonly DomainTypes.Collection[]>;

interface CollectionRowOperations {
  readonly applyCollectionRow: ApplyCollectionRow;
  readonly setCollectionNoteCount: (
    collectionId: number,
    count: number,
  ) => void;
}

interface CollectionOrderingOperations {
  readonly handleDeleteCollection: DeleteCollectionHandler;
  readonly handleRenameCollection: RenameCollectionHandler;
  readonly handleReorderCollections: ReorderCollectionsHandler;
}

const { deleteCollection, renameCollection, reorderCollections } = apiModule,
  mergeCollectionRow = function mergeCollectionRow(
    collection: Readonly<DomainTypes.Collection>,
    updatedCollection: Readonly<DomainTypes.Collection>,
  ): DomainTypes.Collection {
    if (collection.id === updatedCollection.id) {
      return { ...collection, ...updatedCollection };
    }
    return collection;
  },
  addOrMergeCollectionRow = function addOrMergeCollectionRow(
    current: readonly DomainTypes.Collection[],
    updatedCollection: Readonly<DomainTypes.Collection>,
  ): DomainTypes.Collection[] {
    const isExisting = current.some(
      (collection) => collection.id === updatedCollection.id,
    );

    if (!isExisting) {
      return [...current, updatedCollection];
    }

    return current.map((collection) =>
      mergeCollectionRow(collection, updatedCollection),
    );
  },
  applyCollectionRowFor = function applyCollectionRowFor(
    setCollections: CollectionSetter,
    updatedCollection: Readonly<DomainTypes.Collection> | undefined,
  ): void {
    if (!updatedCollection) {
      return;
    }

    setCollections((current) =>
      addOrMergeCollectionRow(current, updatedCollection),
    );
  },
  updateCollectionNoteCount = function updateCollectionNoteCount(
    collection: Readonly<DomainTypes.Collection>,
    collectionId: number,
    count: number,
  ): DomainTypes.Collection {
    if (collection.id !== collectionId || collection.note_count === count) {
      return collection;
    }
    return { ...collection, note_count: count };
  },
  updateNoteCountRows = function updateNoteCountRows(
    current: readonly DomainTypes.Collection[],
    collectionId: number,
    count: number,
  ): readonly DomainTypes.Collection[] {
    const next = current.map((collection) =>
      updateCollectionNoteCount(collection, collectionId, count),
    );

    if (next.some((collection, index) => collection !== current[index])) {
      return next;
    }
    return current;
  },
  setCollectionNoteCountFor = function setCollectionNoteCountFor(
    setCollections: CollectionSetter,
    collectionId: number,
    count: number,
  ): void {
    if (
      !Number.isInteger(collectionId) ||
      !Number.isInteger(count) ||
      count < 0
    ) {
      return;
    }

    setCollections((current) =>
      updateNoteCountRows(current, collectionId, count),
    );
  },
  collectionRows = function collectionRows(
    setCollections: CollectionSetter,
  ): CollectionRowOperations {
    // Reconcile the list from a single server row after a mutation, rather than
    // Refetching every collection. A full fetch would flip `loadingCollections`
    // And drop the caller's just-landed focus, so one row changes in place.
    return {
      applyCollectionRow: (updatedCollection): void => {
        applyCollectionRowFor(setCollections, updatedCollection);
      },
      setCollectionNoteCount: (collectionId, count): void => {
        setCollectionNoteCountFor(setCollections, collectionId, count);
      },
    };
  },
  renameCollectionRow = async function renameCollectionRow(
    collectionId: number,
    name: string,
    applyCollectionRow: ApplyCollectionRow,
  ): Promise<DomainTypes.Collection> {
    const payload = await renameCollection(collectionId, name);
    applyCollectionRow(payload.collection);
    return payload.collection;
  },
  reorderCollectionRows = async function reorderCollectionRows(
    ids: readonly number[],
    setCollections: CollectionSetter,
  ): Promise<readonly DomainTypes.Collection[]> {
    const payload = await reorderCollections(ids),
      nextCollections = payload.collections;
    // Apply the server's order directly instead of round-tripping through
    // `refreshCollections`: a reorder is not a load, and flipping the loading
    // Flag would blank the table mid-drag.
    setCollections(nextCollections);
    return nextCollections;
  },
  findNextCollection = function findNextCollection(
    collections: readonly DomainTypes.Collection[],
    collectionId: number,
  ): DomainTypes.Collection | undefined {
    const index = collections.findIndex(
      (collection) => collection.id === collectionId,
    );
    return (
      collections.at(index + 1) ??
      collections.at(index - 1) ??
      collections.find((collection) => collection.id !== collectionId)
    );
  },
  removeCollectionRow = function removeCollectionRow(
    setCollections: CollectionSetter,
    collections: readonly DomainTypes.Collection[],
    collectionId: number,
  ): void {
    const remaining = collections.filter(
      (collection) => collection.id !== collectionId,
    );
    setCollections(remaining);
  },
  deleteCollectionRow = async function deleteCollectionRow(
    collectionId: number,
    collections: readonly DomainTypes.Collection[],
    setCollections: CollectionSetter,
  ): Promise<{ nextCollectionId: number | undefined }> {
    const nextCollection = findNextCollection(collections, collectionId);
    await deleteCollection(collectionId);
    removeCollectionRow(setCollections, collections, collectionId);
    return {
      nextCollectionId: nextCollection?.id ?? undefined,
    };
  },
  createDeleteCollectionHandler = function createDeleteCollectionHandler(
    collections: readonly DomainTypes.Collection[],
    setCollections: CollectionSetter,
  ): DeleteCollectionHandler {
    return async function handleDeleteCollection(
      collectionId: number,
    ): Promise<{ nextCollectionId: number | undefined }> {
      return deleteCollectionRow(collectionId, collections, setCollections);
    };
  },
  createRenameCollectionHandler = function createRenameCollectionHandler(
    applyCollectionRow: ApplyCollectionRow,
  ): RenameCollectionHandler {
    return async function handleRenameCollection(
      collectionId: number,
      name: string,
    ): Promise<DomainTypes.Collection> {
      return renameCollectionRow(collectionId, name, applyCollectionRow);
    };
  },
  createReorderCollectionsHandler = function createReorderCollectionsHandler(
    setCollections: CollectionSetter,
  ): ReorderCollectionsHandler {
    return async function handleReorderCollections(
      ids: readonly number[],
    ): Promise<readonly DomainTypes.Collection[]> {
      return reorderCollectionRows(ids, setCollections);
    };
  },
  collectionOrdering = function collectionOrdering(
    applyCollectionRow: ApplyCollectionRow,
    collections: readonly DomainTypes.Collection[],
    setCollections: CollectionSetter,
  ): CollectionOrderingOperations {
    return {
      handleDeleteCollection: createDeleteCollectionHandler(
        collections,
        setCollections,
      ),
      handleRenameCollection: createRenameCollectionHandler(applyCollectionRow),
      handleReorderCollections: createReorderCollectionsHandler(setCollections),
    };
  },
  collectionsMutationsModule = {
    collectionOrdering,
    collectionRows,
  };

export default collectionsMutationsModule;
