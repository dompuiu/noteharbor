import type { Dispatch, SetStateAction } from "react";
import type { AddTarget } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import showcaseActionHelpersModule from "./showcase-action-helpers";

interface ShowcaseAddsContext {
  readonly addTarget: AddTarget | undefined;
  readonly placeCreated: (
    parentId: number | undefined,
    afterId: number | undefined,
    created: readonly DomainTypes.ShowcaseNode[],
  ) => Promise<void>;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly showcaseId: number;
}

const createShowcaseAddsActions = function createShowcaseAddsActions(
  context: ShowcaseAddsContext,
): {
  handleAddGrouping: (name: string) => Promise<void>;
  handleAddNotes: (
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ) => Promise<void>;
  handleAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
} {
  const {
      addTarget,
      placeCreated,
      reportActionError,
      setActionError,
      showcaseId,
    } = context,
    {
      isShowcaseNodePayload,
      isShowcaseNodesPayload,
      requireAddTargetParentId,
      resolveAddNotes,
    } = showcaseActionHelpersModule,
    { createCatalogEntry, createShowcaseNode } = apiModule,
    createAndPlaceNotes = async function createAndPlaceNotes(
      orderedIds: readonly number[],
      parentId: number,
      afterId: number | undefined,
    ): Promise<void> {
      const result = await createShowcaseNode(showcaseId, {
        note_ids: orderedIds,
        parent_id: parentId,
        type: "notes",
      });

      if (!isShowcaseNodesPayload(result)) {
        throw new Error("The notes response was not a node list.");
      }

      await placeCreated(parentId, afterId, result.nodes);
      setActionError("");
    },
    createdShellNodes = async function createdShellNodes(
      entries: readonly DomainTypes.CatalogEntry[],
      parentId: number,
    ): Promise<readonly DomainTypes.ShowcaseNode[]> {
      const created: DomainTypes.ShowcaseNode[] = [];

      for (const entry of entries) {
        const result = await createCatalogEntry(showcaseId, {
          entry,
          parentId,
        });

        if (!isShowcaseNodePayload(result)) {
          throw new Error("The placeholder response was not a node.");
        }

        created.push(result.node);
      }

      return created;
    },
    handleAddNotes = async function handleAddNotes(
      noteIds: readonly number[],
      allNotes: readonly DomainTypes.Note[],
    ): Promise<void> {
      const { afterId, orderedIds, parentId } = resolveAddNotes(
        addTarget,
        noteIds,
        allNotes,
      );

      if (orderedIds.length === 0) {
        return;
      }

      try {
        await createAndPlaceNotes(orderedIds, parentId, afterId);
      } catch (error) {
        reportActionError(error, "Could not add the notes.");
        throw error;
      }
    },
    handleAddShells = async function handleAddShells(
      entries: readonly DomainTypes.CatalogEntry[],
    ): Promise<void> {
      const parentId = requireAddTargetParentId(
          addTarget,
          "A placeholder needs a category or grouping.",
        ),
        afterId = addTarget?.afterId;

      try {
        const created = await createdShellNodes(entries, parentId);

        await placeCreated(parentId, afterId, created);
        setActionError("");
      } catch (error) {
        reportActionError(error, "Could not add the placeholders.");
        throw error;
      }
    },
    handleAddGrouping = async function handleAddGrouping(
      name: string,
    ): Promise<void> {
      const parentId = requireAddTargetParentId(
          addTarget,
          "A grouping needs a category or grouping.",
        ),
        result = await createShowcaseNode(showcaseId, {
          name,
          parent_id: parentId,
          type: "grouping",
        });

      if (!isShowcaseNodePayload(result)) {
        throw new Error("The grouping response was not a node.");
      }

      await placeCreated(parentId, addTarget?.afterId, [result.node]);
      setActionError("");
    };

  return { handleAddGrouping, handleAddNotes, handleAddShells };
};

export default createShowcaseAddsActions;
