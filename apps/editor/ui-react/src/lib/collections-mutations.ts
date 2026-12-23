import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

const { deleteCollection, renameCollection, reorderCollections } = apiModule,
  collectionRows = function collectionRows(
    setCollections: Dispatch<SetStateAction<readonly DomainTypes.Collection[]>>,
  ): {
    applyCollectionRow: (
      updatedCollection: DomainTypes.Collection | undefined,
    ) => void;
    setCollectionNoteCount: (collectionId: number, count: number) => void;
  } {
    // Reconcile the list from a single server row after a mutation, rather than
    // Refetching every collection. A full refresh flips `loadingCollections`
    // (blanking the table) and can drop the caller's just-landed focus — neither
    // Of which a one-row change should do.
    const applyCollectionRow = function applyCollectionRow(
      updatedCollection: DomainTypes.Collection | undefined,
    ): void {
      if (!updatedCollection) {
        return;
      }

      setCollections((current) => {
        const exists = current.some(
          (collection) => collection.id === updatedCollection.id,
        );

        if (!exists) {
          return [...current, updatedCollection];
        }

        return current.map((collection) => {
          if (collection.id === updatedCollection.id) {
            return { ...collection, ...updatedCollection };
          }
          return collection;
        });
      });
    };
    {
      // The collection rows carry a note count from the list payload. Note
      // Mutations happen on the Table screen, which owns the authoritative rows, so
      // It reports the landed count back here instead of refetching every
      // Collection — a full refresh would blank the table it just painted and drop
      // The collector's place. The rail repaints from this one row.
      const setCollectionNoteCount = function setCollectionNoteCount(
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

        setCollections((current) => {
          const next = current.map((collection) => {
            if (
              collection.id !== collectionId ||
              collection.note_count === count
            ) {
              return collection;
            }
            return { ...collection, note_count: count };
          });

          if (next.some((collection, index) => collection !== current[index])) {
            return next;
          }
          return current;
        });
      };

      return { applyCollectionRow, setCollectionNoteCount };
    }
  },
  collectionOrdering = function collectionOrdering(
    applyCollectionRow: (
      updatedCollection: DomainTypes.Collection | undefined,
    ) => void,
    collections: readonly DomainTypes.Collection[],
    setCollections: Dispatch<SetStateAction<readonly DomainTypes.Collection[]>>,
  ): {
    handleDeleteCollection: (
      collectionId: number,
    ) => Promise<{ nextCollectionId: number | undefined }>;
    handleRenameCollection: (
      collectionId: number,
      name: string,
    ) => Promise<DomainTypes.Collection>;
    handleReorderCollections: (
      ids: readonly number[],
    ) => Promise<readonly DomainTypes.Collection[]>;
  } {
    const handleRenameCollection = async function handleRenameCollection(
      collectionId: number,
      name: string,
    ): Promise<DomainTypes.Collection> {
      const payload = await renameCollection(collectionId, name);
      applyCollectionRow(payload.collection);
      return payload.collection;
    };
    {
      const handleReorderCollections = async function handleReorderCollections(
        ids: readonly number[],
      ): Promise<readonly DomainTypes.Collection[]> {
        const payload = await reorderCollections(ids),
          nextCollections = payload.collections;
        // Apply the server's order directly instead of round-tripping through
        // `refreshCollections`: a reorder is not a load, and flipping the loading
        // Flag would blank the table mid-drag.
        setCollections(nextCollections);
        return nextCollections;
      };
      {
        const handleDeleteCollection = async function handleDeleteCollection(
          collectionId: number,
        ): Promise<{ nextCollectionId: number | undefined }> {
          const index = collections.findIndex(
              (collection) => collection.id === collectionId,
            ),
            nextCollection =
              collections.at(index + 1) ??
              collections.at(index - 1) ??
              collections.find((collection) => collection.id !== collectionId);

          await deleteCollection(collectionId);

          {
            const remaining = collections.filter(
              (collection) => collection.id !== collectionId,
            );
            setCollections(remaining);
          }

          return {
            nextCollectionId: nextCollection?.id ?? undefined,
          };
        };

        return {
          handleDeleteCollection,
          handleRenameCollection,
          handleReorderCollections,
        };
      }
    }
  },
  collectionsMutationsModule = {
    collectionOrdering,
    collectionRows,
  };

export default collectionsMutationsModule;
