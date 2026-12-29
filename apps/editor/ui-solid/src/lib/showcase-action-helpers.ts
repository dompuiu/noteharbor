/* oxlint-disable typescript/prefer-readonly-parameter-types -- The showcase-action-helpers module keeps the ported React structure and co-located handlers. */
import type { AddTarget, CardFilter } from "./showcase-screen";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import showcaseNoteLabelsModule from "./showcase-note-labels";

interface SiblingLabels {
  readonly replacementLabel: string;
  readonly oldLabel: string;
}

const { showcaseNoteTitleParts: showcaseNoteTitlePartsSolid } =
    showcaseNoteLabelsModule,
  {
    getShowcaseTree: getShowcaseTreeSolid,
    replaceCatalogEntryWithNote: replaceCatalogEntryWithNoteSolid,
    updateNode: updateNodeSolid,
  } = apiModule,
  firstCatalogEntrySolid = function firstCatalogEntrySolid(
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ): DomainTypes.CatalogEntry {
    return entriesSolid[0] ?? {};
  },
  resolveOwnershipFocusSelectorSolid =
    function resolveOwnershipFocusSelectorSolid(
      targetSolid: {
        readonly nodeId: number | undefined;
        readonly role: "check" | "ownership";
      },
      sectionSolid: LockedReferenceObject<LockedHTMLElement | null>,
      cardFilterSolid: CardFilter,
    ): string {
      const targetSelectorSolid =
        `.showcase-catalog-cell[data-showcase-node-id="${targetSolid.nodeId}"] ` +
        `[data-showcase-focus="${targetSolid.role}"]`;

      if (sectionSolid.current?.querySelector(targetSelectorSolid)) {
        return targetSelectorSolid;
      }

      return `[data-showcase-filter="${cardFilterSolid}"]`;
    },
  isShowcaseNodePayloadSolid = function isShowcaseNodePayloadSolid(
    payloadSolid: ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload,
  ): payloadSolid is ApiTypes.ShowcaseNodePayload {
    return "node" in payloadSolid;
  },
  isShowcaseNodesPayloadSolid = function isShowcaseNodesPayloadSolid(
    payloadSolid: ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload,
  ): payloadSolid is ApiTypes.ShowcaseNodesPayload {
    return "nodes" in payloadSolid;
  },
  getShowcaseTreeOrUndefinedSolid =
    async function getShowcaseTreeOrUndefinedSolid(
      showcaseIdSolid: number,
    ): Promise<ApiTypes.ShowcaseTreePayload | undefined> {
      try {
        return await getShowcaseTreeSolid(showcaseIdSolid);
      } catch {
        return undefined;
      }
    },
  categoryNodeValueSolid = function categoryNodeValueSolid(
    trimmedSolid: string,
    matchSolid: DomainTypes.Category | undefined,
  ): Record<string, unknown> {
    if (matchSolid) {
      return { category_id: matchSolid.id, type: "category" };
    }

    return { name: trimmedSolid, type: "category" };
  },
  removedNodeBodySolid = function removedNodeBodySolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): string {
    if (nodeSolid.node_type === "grouping") {
      return "The grouping and everything inside it leave this showcase. The notes stay in their collections.";
    }

    return "The card leaves this showcase. The note stays in its collection.";
  },
  replaceSuccessMessageSolid = function replaceSuccessMessageSolid(
    wasShellSolid: boolean,
  ): string {
    if (wasShellSolid) {
      return "Placeholder replaced with a note.";
    }

    return "Note replaced.";
  },
  replaceFailureMessageSolid = function replaceFailureMessageSolid(
    wasShellSolid: boolean,
  ): string {
    if (wasShellSolid) {
      return "Could not replace the shell.";
    }

    return "Could not replace the note.";
  },
  noteOwnershipRoleSolid = function noteOwnershipRoleSolid(
    isOwnedSolid: boolean,
  ): "check" | "ownership" {
    if (isOwnedSolid) {
      return "check";
    }

    return "ownership";
  },
  orderedNoteIdsSolid = function orderedNoteIdsSolid(
    noteIdsSolid: readonly number[],
    allNotesSolid: readonly DomainTypes.Note[],
  ): readonly number[] {
    const byIdSolid = new Map(
      allNotesSolid.map((noteSolid) => [noteSolid.id, noteSolid]),
    );

    return noteIdsSolid.filter(
      (noteIdSolid) =>
        Number.isInteger(noteIdSolid) && byIdSolid.has(noteIdSolid),
    );
  },
  createShowcasesRefresherSolid = function createShowcasesRefresherSolid(
    refreshShowcasesSolid?: () => Promise<void>,
  ): () => Promise<void> {
    return async function refreshShowcasesQuietlySolid(): Promise<void> {
      if (!refreshShowcasesSolid) {
        return;
      }

      try {
        await refreshShowcasesSolid();
      } catch {
        // A stale showcase list does not fail the card action.
      }
    };
  },
  writeSwappedNodeSolid = async function writeSwappedNodeSolid(
    nodeIdSolid: number,
    noteIdSolid: number,
    isFromShellSolid: boolean,
  ): Promise<DomainTypes.ShowcaseNode> {
    if (isFromShellSolid) {
      const { node: nodeSolid } = await replaceCatalogEntryWithNoteSolid(
        nodeIdSolid,
        noteIdSolid,
      );
      return nodeSolid;
    }

    const { node: nodeSolid } = await updateNodeSolid(nodeIdSolid, {
      note_id: noteIdSolid,
    });
    return nodeSolid;
  },
  swapFailureMessageSolid = function swapFailureMessageSolid(
    isFromShellSolid: boolean,
  ): string {
    if (isFromShellSolid) {
      return "The placeholder was not replaced.";
    }

    return "The note was not replaced.";
  },
  siblingReplacementLabelsSolid = function siblingReplacementLabelsSolid(
    targetSolid: DomainTypes.ShowcaseNode,
    siblingSolid: DomainTypes.Note,
  ): SiblingLabels {
    return {
      oldLabel:
        showcaseNoteTitlePartsSolid(targetSolid.note ?? {}).join(" · ") ||
        "Note",
      replacementLabel:
        showcaseNoteTitlePartsSolid(siblingSolid).join(" · ") || "the sibling",
    };
  },
  requireAddTargetParentIdSolid = function requireAddTargetParentIdSolid(
    addTargetSolid: AddTarget | undefined,
    messageSolid: string,
  ): number {
    const parentIdSolid = addTargetSolid?.parent.id;

    if (
      addTargetSolid === undefined ||
      parentIdSolid === undefined ||
      parentIdSolid === 0
    ) {
      throw new Error(messageSolid);
    }
    return parentIdSolid;
  },
  resolveAddNotesSolid = function resolveAddNotesSolid(
    addTargetSolid: AddTarget | undefined,
    noteIdsSolid: readonly number[],
    allNotesSolid: readonly DomainTypes.Note[],
  ): {
    readonly afterId: number | undefined;
    readonly orderedIds: readonly number[];
    readonly parentId: number;
  } {
    const parentIdSolid = requireAddTargetParentIdSolid(
      addTargetSolid,
      "Notes need a category or grouping.",
    );
    return {
      afterId: addTargetSolid?.afterId,
      orderedIds: orderedNoteIdsSolid(noteIdsSolid, allNotesSolid),
      parentId: parentIdSolid,
    };
  },
  showcaseActionHelpersModuleSolid = {
    categoryNodeValue: categoryNodeValueSolid,
    createShowcasesRefresher: createShowcasesRefresherSolid,
    firstCatalogEntry: firstCatalogEntrySolid,
    getShowcaseTreeOrUndefined: getShowcaseTreeOrUndefinedSolid,
    isShowcaseNodePayload: isShowcaseNodePayloadSolid,
    isShowcaseNodesPayload: isShowcaseNodesPayloadSolid,
    noteOwnershipRole: noteOwnershipRoleSolid,
    orderedNoteIds: orderedNoteIdsSolid,
    removedNodeBody: removedNodeBodySolid,
    replaceFailureMessage: replaceFailureMessageSolid,
    replaceSuccessMessage: replaceSuccessMessageSolid,
    requireAddTargetParentId: requireAddTargetParentIdSolid,
    resolveAddNotes: resolveAddNotesSolid,
    resolveOwnershipFocusSelector: resolveOwnershipFocusSelectorSolid,
    siblingReplacementLabels: siblingReplacementLabelsSolid,
    swapFailureMessage: swapFailureMessageSolid,
    writeSwappedNode: writeSwappedNodeSolid,
  };

export default showcaseActionHelpersModuleSolid;
