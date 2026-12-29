/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- The showcase-action-adds module keeps the ported React structure and co-located handlers. */
import type { Setter } from "solid-js";
import type { AddTarget } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import showcaseActionHelpersModule from "./showcase-action-helpers";

interface ShowcaseAddsContext {
  readonly addTarget: AddTarget | undefined;
  readonly placeCreated: (
    parentIdSolid: number | undefined,
    afterIdSolid: number | undefined,
    createdSolid: readonly DomainTypes.ShowcaseNode[],
  ) => Promise<void>;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Setter<string>;
  readonly showcaseId: number;
}

interface ShowcaseAddsActions {
  readonly handleAddGrouping: (nameSolid: string) => Promise<void>;
  readonly handleAddNotes: (
    noteIdsSolid: readonly number[],
    allNotesSolid: readonly DomainTypes.Note[],
  ) => Promise<void>;
  readonly handleAddShells: (
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
}

interface AddNotesPlacement {
  readonly afterId: number | undefined;
  readonly orderedIds: readonly number[];
  readonly parentId: number;
}

const {
    isShowcaseNodePayload: isShowcaseNodePayloadSolid,
    isShowcaseNodesPayload: isShowcaseNodesPayloadSolid,
    requireAddTargetParentId: requireAddTargetParentIdSolid,
    resolveAddNotes: resolveAddNotesSolid,
  } = showcaseActionHelpersModule,
  {
    createCatalogEntry: createCatalogEntrySolid,
    createShowcaseNode: createShowcaseNodeSolid,
  } = apiModule,
  createAndPlaceNotesSolid = async function createAndPlaceNotesSolid(
    contextSolid: ShowcaseAddsContext,
    placementSolid: AddNotesPlacement,
  ): Promise<void> {
    const resultSolid = await createShowcaseNodeSolid(contextSolid.showcaseId, {
      note_ids: placementSolid.orderedIds,
      parent_id: placementSolid.parentId,
      type: "notes",
    });

    if (!isShowcaseNodesPayloadSolid(resultSolid)) {
      throw new Error("The notes response was not a node list.");
    }
    await contextSolid.placeCreated(
      placementSolid.parentId,
      placementSolid.afterId,
      resultSolid.nodes,
    );
    contextSolid.setActionError("");
  },
  createShellNodeSolid = async function createShellNodeSolid(
    contextSolid: ShowcaseAddsContext,
    entrySolid: DomainTypes.CatalogEntry,
    parentIdSolid: number,
  ): Promise<DomainTypes.ShowcaseNode> {
    const resultSolid = await createCatalogEntrySolid(contextSolid.showcaseId, {
      entry: entrySolid,
      parentId: parentIdSolid,
    });

    if (!isShowcaseNodePayloadSolid(resultSolid)) {
      throw new Error("The placeholder response was not a node.");
    }
    return resultSolid.node;
  },
  createdShellNodesSolid = async function createdShellNodesSolid(
    contextSolid: ShowcaseAddsContext,
    entriesSolid: readonly DomainTypes.CatalogEntry[],
    parentIdSolid: number,
  ): Promise<readonly DomainTypes.ShowcaseNode[]> {
    if (entriesSolid.length === 0) {
      return [];
    }
    const [entrySolid, ...restSolid] = entriesSolid,
      nodeSolid = await createShellNodeSolid(
        contextSolid,
        entrySolid,
        parentIdSolid,
      ),
      remainingSolid = await createdShellNodesSolid(
        contextSolid,
        restSolid,
        parentIdSolid,
      );

    return [nodeSolid, ...remainingSolid];
  },
  addShowcaseNotesSolid = async function addShowcaseNotesSolid(
    contextSolid: ShowcaseAddsContext,
    noteIdsSolid: readonly number[],
    allNotesSolid: readonly DomainTypes.Note[],
  ): Promise<void> {
    const {
      afterId: afterIdSolid,
      orderedIds: orderedIdsSolid,
      parentId: parentIdSolid,
    } = resolveAddNotesSolid(
      contextSolid.addTarget,
      noteIdsSolid,
      allNotesSolid,
    );
    if (orderedIdsSolid.length === 0) {
      return;
    }
    try {
      await createAndPlaceNotesSolid(contextSolid, {
        afterId: afterIdSolid,
        orderedIds: orderedIdsSolid,
        parentId: parentIdSolid,
      });
    } catch (error) {
      contextSolid.reportActionError(error, "Could not add the notes.");
      throw error;
    }
  },
  addShowcaseShellsSolid = async function addShowcaseShellsSolid(
    contextSolid: ShowcaseAddsContext,
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ): Promise<void> {
    const parentIdSolid = requireAddTargetParentIdSolid(
        contextSolid.addTarget,
        "A placeholder needs a category or grouping.",
      ),
      afterIdSolid = contextSolid.addTarget?.afterId;

    try {
      const createdSolid = await createdShellNodesSolid(
        contextSolid,
        entriesSolid,
        parentIdSolid,
      );

      await contextSolid.placeCreated(
        parentIdSolid,
        afterIdSolid,
        createdSolid,
      );
      contextSolid.setActionError("");
    } catch (error) {
      contextSolid.reportActionError(error, "Could not add the placeholders.");
      throw error;
    }
  },
  createGroupingNodeSolid = async function createGroupingNodeSolid(
    contextSolid: ShowcaseAddsContext,
    nameSolid: string,
    parentIdSolid: number,
  ): Promise<DomainTypes.ShowcaseNode> {
    const resultSolid = await createShowcaseNodeSolid(contextSolid.showcaseId, {
      name: nameSolid,
      parent_id: parentIdSolid,
      type: "grouping",
    });

    if (!isShowcaseNodePayloadSolid(resultSolid)) {
      throw new Error("The grouping response was not a node.");
    }
    return resultSolid.node;
  },
  addShowcaseGroupingSolid = async function addShowcaseGroupingSolid(
    contextSolid: ShowcaseAddsContext,
    nameSolid: string,
  ): Promise<void> {
    const parentIdSolid = requireAddTargetParentIdSolid(
        contextSolid.addTarget,
        "A grouping needs a category or grouping.",
      ),
      nodeSolid = await createGroupingNodeSolid(
        contextSolid,
        nameSolid,
        parentIdSolid,
      );

    await contextSolid.placeCreated(
      parentIdSolid,
      contextSolid.addTarget?.afterId,
      [nodeSolid],
    );
    contextSolid.setActionError("");
  },
  createShowcaseAddsActionsSolid = function createShowcaseAddsActionsSolid(
    contextSolid: ShowcaseAddsContext,
  ): ShowcaseAddsActions {
    return {
      handleAddGrouping: async (nameSolid): Promise<void> =>
        addShowcaseGroupingSolid(contextSolid, nameSolid),
      handleAddNotes: async (noteIdsSolid, allNotesSolid): Promise<void> =>
        addShowcaseNotesSolid(contextSolid, noteIdsSolid, allNotesSolid),
      handleAddShells: async (entriesSolid): Promise<void> =>
        addShowcaseShellsSolid(contextSolid, entriesSolid),
    };
  };

export default createShowcaseAddsActionsSolid;
