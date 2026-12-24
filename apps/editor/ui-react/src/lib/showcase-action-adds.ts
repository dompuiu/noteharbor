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

interface ShowcaseAddsActions {
  readonly handleAddGrouping: (name: string) => Promise<void>;
  readonly handleAddNotes: (
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ) => Promise<void>;
  readonly handleAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
}

interface AddNotesPlacement {
  readonly afterId: number | undefined;
  readonly orderedIds: readonly number[];
  readonly parentId: number;
}

const {
    isShowcaseNodePayload,
    isShowcaseNodesPayload,
    requireAddTargetParentId,
    resolveAddNotes,
  } = showcaseActionHelpersModule,
  { createCatalogEntry, createShowcaseNode } = apiModule,
  createAndPlaceNotes = async function createAndPlaceNotes(
    context: ShowcaseAddsContext,
    placement: AddNotesPlacement,
  ): Promise<void> {
    const result = await createShowcaseNode(context.showcaseId, {
      note_ids: placement.orderedIds,
      parent_id: placement.parentId,
      type: "notes",
    });

    if (!isShowcaseNodesPayload(result)) {
      throw new Error("The notes response was not a node list.");
    }
    await context.placeCreated(
      placement.parentId,
      placement.afterId,
      result.nodes,
    );
    context.setActionError("");
  },
  createShellNode = async function createShellNode(
    context: ShowcaseAddsContext,
    entry: DomainTypes.CatalogEntry,
    parentId: number,
  ): Promise<DomainTypes.ShowcaseNode> {
    const result = await createCatalogEntry(context.showcaseId, {
      entry,
      parentId,
    });

    if (!isShowcaseNodePayload(result)) {
      throw new Error("The placeholder response was not a node.");
    }
    return result.node;
  },
  createdShellNodes = async function createdShellNodes(
    context: ShowcaseAddsContext,
    entries: readonly DomainTypes.CatalogEntry[],
    parentId: number,
  ): Promise<readonly DomainTypes.ShowcaseNode[]> {
    if (entries.length === 0) {
      return [];
    }
    const [entry, ...rest] = entries,
      node = await createShellNode(context, entry, parentId),
      remaining = await createdShellNodes(context, rest, parentId);

    return [node, ...remaining];
  },
  addShowcaseNotes = async function addShowcaseNotes(
    context: ShowcaseAddsContext,
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ): Promise<void> {
    const { afterId, orderedIds, parentId } = resolveAddNotes(
      context.addTarget,
      noteIds,
      allNotes,
    );
    if (orderedIds.length === 0) {
      return;
    }
    try {
      await createAndPlaceNotes(context, { afterId, orderedIds, parentId });
    } catch (error) {
      context.reportActionError(error, "Could not add the notes.");
      throw error;
    }
  },
  addShowcaseShells = async function addShowcaseShells(
    context: ShowcaseAddsContext,
    entries: readonly DomainTypes.CatalogEntry[],
  ): Promise<void> {
    const parentId = requireAddTargetParentId(
        context.addTarget,
        "A placeholder needs a category or grouping.",
      ),
      afterId = context.addTarget?.afterId;

    try {
      const created = await createdShellNodes(context, entries, parentId);

      await context.placeCreated(parentId, afterId, created);
      context.setActionError("");
    } catch (error) {
      context.reportActionError(error, "Could not add the placeholders.");
      throw error;
    }
  },
  createGroupingNode = async function createGroupingNode(
    context: ShowcaseAddsContext,
    name: string,
    parentId: number,
  ): Promise<DomainTypes.ShowcaseNode> {
    const result = await createShowcaseNode(context.showcaseId, {
      name,
      parent_id: parentId,
      type: "grouping",
    });

    if (!isShowcaseNodePayload(result)) {
      throw new Error("The grouping response was not a node.");
    }
    return result.node;
  },
  addShowcaseGrouping = async function addShowcaseGrouping(
    context: ShowcaseAddsContext,
    name: string,
  ): Promise<void> {
    const parentId = requireAddTargetParentId(
        context.addTarget,
        "A grouping needs a category or grouping.",
      ),
      node = await createGroupingNode(context, name, parentId);

    await context.placeCreated(parentId, context.addTarget?.afterId, [node]);
    context.setActionError("");
  },
  createShowcaseAddsActions = function createShowcaseAddsActions(
    context: ShowcaseAddsContext,
  ): ShowcaseAddsActions {
    return {
      handleAddGrouping: async (name): Promise<void> =>
        addShowcaseGrouping(context, name),
      handleAddNotes: async (noteIds, allNotes): Promise<void> =>
        addShowcaseNotes(context, noteIds, allNotes),
      handleAddShells: async (entries): Promise<void> =>
        addShowcaseShells(context, entries),
    };
  };

export default createShowcaseAddsActions;
