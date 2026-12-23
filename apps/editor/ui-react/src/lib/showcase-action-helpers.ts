import type { AddTarget, CardFilter } from "./showcase-screen";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import showcaseNoteLabelsModule from "./showcase-note-labels";

interface SiblingLabels {
  readonly replacementLabel: string;
  readonly oldLabel: string;
}

const { showcaseNoteTitleParts } = showcaseNoteLabelsModule,
  { getShowcaseTree, replaceCatalogEntryWithNote, updateNode } = apiModule,
  firstCatalogEntry = function firstCatalogEntry(
    entries: readonly DomainTypes.CatalogEntry[],
  ): DomainTypes.CatalogEntry {
    return entries[0] ?? {};
  },
  resolveOwnershipFocusSelector = function resolveOwnershipFocusSelector(
    target: {
      readonly nodeId: number | undefined;
      readonly role: "check" | "ownership";
    },
    section: LockedReferenceObject<LockedHTMLElement | null>,
    cardFilter: CardFilter,
  ): string {
    const targetSelector =
      `.showcase-catalog-cell[data-showcase-node-id="${target.nodeId}"] ` +
      `[data-showcase-focus="${target.role}"]`;

    if (section.current?.querySelector(targetSelector)) {
      return targetSelector;
    }

    return `[data-showcase-filter="${cardFilter}"]`;
  },
  isShowcaseNodePayload = function isShowcaseNodePayload(
    payload: ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload,
  ): payload is ApiTypes.ShowcaseNodePayload {
    return "node" in payload;
  },
  isShowcaseNodesPayload = function isShowcaseNodesPayload(
    payload: ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload,
  ): payload is ApiTypes.ShowcaseNodesPayload {
    return "nodes" in payload;
  },
  getShowcaseTreeOrUndefined = async function getShowcaseTreeOrUndefined(
    showcaseId: number,
  ): Promise<ApiTypes.ShowcaseTreePayload | undefined> {
    try {
      return await getShowcaseTree(showcaseId);
    } catch {
      return undefined;
    }
  },
  categoryNodeValue = function categoryNodeValue(
    trimmed: string,
    match: DomainTypes.Category | undefined,
  ): Record<string, unknown> {
    if (match) {
      return { category_id: match.id, type: "category" };
    }

    return { name: trimmed, type: "category" };
  },
  removedNodeBody = function removedNodeBody(
    node: DomainTypes.ShowcaseNode,
  ): string {
    if (node.node_type === "grouping") {
      return "The grouping and everything inside it leave this showcase. The notes stay in their collections.";
    }

    return "The card leaves this showcase. The note stays in its collection.";
  },
  replaceSuccessMessage = function replaceSuccessMessage(
    wasShell: boolean,
  ): string {
    if (wasShell) {
      return "Placeholder replaced with a note.";
    }

    return "Note replaced.";
  },
  replaceFailureMessage = function replaceFailureMessage(
    wasShell: boolean,
  ): string {
    if (wasShell) {
      return "Could not replace the shell.";
    }

    return "Could not replace the note.";
  },
  noteOwnershipRole = function noteOwnershipRole(
    isOwned: boolean,
  ): "check" | "ownership" {
    if (isOwned) {
      return "check";
    }

    return "ownership";
  },
  orderedNoteIds = function orderedNoteIds(
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ): readonly number[] {
    const byId = new Map(allNotes.map((note) => [note.id, note]));

    return noteIds.filter(
      (noteId) => Number.isInteger(noteId) && byId.has(noteId),
    );
  },
  createShowcasesRefresher = function createShowcasesRefresher(
    refreshShowcases?: () => Promise<void>,
  ): () => Promise<void> {
    return async function refreshShowcasesQuietly(): Promise<void> {
      if (!refreshShowcases) {
        return;
      }

      try {
        await refreshShowcases();
      } catch {
        // A stale showcase list does not fail the card action.
      }
    };
  },
  writeSwappedNode = async function writeSwappedNode(
    nodeId: number,
    noteId: number,
    isFromShell: boolean,
  ): Promise<DomainTypes.ShowcaseNode> {
    if (isFromShell) {
      const { node } = await replaceCatalogEntryWithNote(nodeId, noteId);
      return node;
    }

    const { node } = await updateNode(nodeId, { note_id: noteId });
    return node;
  },
  swapFailureMessage = function swapFailureMessage(
    isFromShell: boolean,
  ): string {
    if (isFromShell) {
      return "The placeholder was not replaced.";
    }

    return "The note was not replaced.";
  },
  siblingReplacementLabels = function siblingReplacementLabels(
    target: DomainTypes.ShowcaseNode,
    sibling: DomainTypes.Note,
  ): SiblingLabels {
    return {
      oldLabel: showcaseNoteTitleParts(target.note ?? {}).join(" · ") || "Note",
      replacementLabel:
        showcaseNoteTitleParts(sibling).join(" · ") || "the sibling",
    };
  },
  requireAddTargetParentId = function requireAddTargetParentId(
    addTarget: AddTarget | undefined,
    message: string,
  ): number {
    const parentId = addTarget?.parent.id;

    if (addTarget === undefined || parentId === undefined || parentId === 0) {
      throw new Error(message);
    }
    return parentId;
  },
  resolveAddNotes = function resolveAddNotes(
    addTarget: AddTarget | undefined,
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ): {
    readonly afterId: number | undefined;
    readonly orderedIds: readonly number[];
    readonly parentId: number;
  } {
    const parentId = requireAddTargetParentId(
      addTarget,
      "Notes need a category or grouping.",
    );
    return {
      afterId: addTarget?.afterId,
      orderedIds: orderedNoteIds(noteIds, allNotes),
      parentId,
    };
  },
  showcaseActionHelpersModule = {
    categoryNodeValue,
    createShowcasesRefresher,
    firstCatalogEntry,
    getShowcaseTreeOrUndefined,
    isShowcaseNodePayload,
    isShowcaseNodesPayload,
    noteOwnershipRole,
    orderedNoteIds,
    removedNodeBody,
    replaceFailureMessage,
    replaceSuccessMessage,
    requireAddTargetParentId,
    resolveAddNotes,
    resolveOwnershipFocusSelector,
    siblingReplacementLabels,
    swapFailureMessage,
    writeSwappedNode,
  };

export default showcaseActionHelpersModule;
