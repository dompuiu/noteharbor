import { useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import type PendingCollection from "./collection-pending-types";
import apiModule from "./api";

const { createCollection } = apiModule,
  usePendingCollectionDraft = function usePendingCollectionDraft(): {
    beginPendingCollection: () => void;
    discardPendingCollection: () => boolean;
    pendingCollection: PendingCollection | undefined;
    stagePendingCollection: (next?: PendingCollection) => void;
    updatePendingCollectionName: (name: string) => void;
  } {
    // A not-yet-saved collection started from `+ New collection`. It renders as
    // A draft row in the sidebar and an empty edit canvas; Save POSTs it, while
    // Cancel or leaving the `new` route discards it without a request.
    const [pendingCollection, setPendingCollection] = useState<
        PendingCollection | undefined
      >(),
      // The staged row as it stands right now, kept in step by the handlers below
      // Rather than derived on render. A Save clears the state and navigates in
      // One batch, so the route-change effect still sees a stale `pendingCollection`;
      // This ref lets it tell "saved" from "discarded" and announce only the real
      // Discard.
      pendingCollectionReference = useRef<PendingCollection | undefined>(
        undefined,
      );
    {
      // One writer for the staged row: the ref answers synchronously (a discard is
      // One-shot) and the state is what the rail renders, so they never drift.
      const stagePendingCollection = function stagePendingCollection(
        next?: PendingCollection,
      ): void {
        pendingCollectionReference.current = next;
        setPendingCollection(next);
      };
      {
        const beginPendingCollection = function beginPendingCollection(): void {
          if (!pendingCollectionReference.current) {
            stagePendingCollection({ id: "new", name: "Collection" });
          }
        };
        {
          // The draft's name follows the canvas field on every keystroke, so the rail
          // Reads the name about to be saved rather than the placeholder it started
          // With. Nothing POSTs.
          const updatePendingCollectionName =
            function updatePendingCollectionName(name: string): void {
              if (pendingCollectionReference.current) {
                stagePendingCollection({
                  ...pendingCollectionReference.current,
                  name,
                });
              }
            };
          {
            // Answers true when this call dropped a staged row, so the caller announces
            // Only a real discard and a Save's clear is never mistaken for one.
            const doesDiscardPendingCollection =
              function doesDiscardPendingCollection(): boolean {
                if (!pendingCollectionReference.current) {
                  return false;
                }

                stagePendingCollection();
                return true;
              };

            return {
              beginPendingCollection,
              discardPendingCollection: doesDiscardPendingCollection,
              pendingCollection,
              stagePendingCollection,
              updatePendingCollectionName,
            };
          }
        }
      }
    }
  },
  usePendingCollection = function usePendingCollection(
    applyCollectionRow: (
      updatedCollection: DomainTypes.Collection | undefined,
    ) => void,
  ): {
    beginPendingCollection: () => void;
    discardPendingCollection: () => boolean;
    handleCreateCollection: (name?: string) => Promise<DomainTypes.Collection>;
    pendingCollection: PendingCollection | undefined;
    updatePendingCollectionName: (name: string) => void;
  } {
    const {
      beginPendingCollection,
      discardPendingCollection,
      pendingCollection,
      stagePendingCollection,
      updatePendingCollectionName,
    } = usePendingCollectionDraft();
    {
      const handleCreateCollection = async function handleCreateCollection(
        name?: string,
      ): Promise<DomainTypes.Collection> {
        const payload = await createCollection(name),
          createdCollection = payload.collection;

        applyCollectionRow(createdCollection);
        // A pending draft (if any) is now real; drop it so the sidebar shows
        // Only the server row. Clearing both says the draft was saved, not
        // Discarded.
        stagePendingCollection();

        return createdCollection;
      };

      return {
        beginPendingCollection,
        discardPendingCollection,
        handleCreateCollection,
        pendingCollection,
        updatePendingCollectionName,
      };
    }
  },
  collectionsPendingModule = {
    usePendingCollection,
  };

export default collectionsPendingModule;
