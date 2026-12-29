/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The showcase-action-notes module keeps the ported React structure and co-located handlers. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface ShowcaseNoteActionsContext {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly replaceNodeId: number | undefined;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Setter<string>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  readonly setReplaceNodeId: Setter<number | undefined>;
  readonly setSiblingTrayNodeId: Setter<number | undefined>;
  readonly showcaseId: number;
  readonly siblingTrayNodeId: number | undefined;
  readonly toastHost: UiTypes.ToastHandle | undefined;
}

interface ReplaceTarget {
  readonly noteId: number;
  readonly target: DomainTypes.ShowcaseNode;
}

interface ShowcaseNoteActions {
  readonly handleReplaceNode: (
    noteIdsSolid: readonly number[],
  ) => Promise<void>;
  readonly handleSiblingReplace: (
    siblingSolid: DomainTypes.Note,
  ) => Promise<void>;
}

interface SwapRequest {
  readonly candidate: DomainTypes.ShowcaseNode;
  readonly nodeId: number;
  readonly noteId: number;
}

interface SwapNodeRequest {
  readonly fromShell?: boolean;
  readonly nodeId: number;
  readonly noteId: number;
}

interface SiblingReplacement {
  readonly previousNoteId: number;
  readonly sibling: DomainTypes.Note;
  readonly target: DomainTypes.ShowcaseNode;
}

interface SiblingReplaceTarget {
  readonly previousNoteId: number;
  readonly target: DomainTypes.ShowcaseNode;
}

const {
    getShowcaseTreeOrUndefined: getShowcaseTreeOrUndefinedSolid,
    replaceFailureMessage: replaceFailureMessageSolid,
    replaceSuccessMessage: replaceSuccessMessageSolid,
    siblingReplacementLabels: siblingReplacementLabelsSolid,
    swapFailureMessage: swapFailureMessageSolid,
    writeSwappedNode: writeSwappedNodeSolid,
  } = showcaseActionHelpersModule,
  { errorText: errorTextSolid, findNodeById: findNodeByIdSolid } =
    showcaseScreenModule,
  { isCatalogEntry: isCatalogEntrySolid } = showcaseTreeModule,
  findReplaceTargetSolid = function findReplaceTargetSolid(
    contextSolid: ShowcaseNoteActionsContext,
    noteIdsSolid: readonly number[],
  ): ReplaceTarget | undefined {
    if (contextSolid.replaceNodeId === undefined) {
      return undefined;
    }
    const targetSolid = findNodeByIdSolid(
        contextSolid.nodesRef.current,
        contextSolid.replaceNodeId,
      ),
      noteIdSolid = noteIdsSolid.at(0);

    if (!targetSolid || noteIdSolid === undefined) {
      return undefined;
    }
    return { noteId: noteIdSolid, target: targetSolid };
  },
  completeReplacementSolid = function completeReplacementSolid(
    contextSolid: ShowcaseNoteActionsContext,
    wasShellSolid: boolean,
  ): void {
    contextSolid.setReplaceNodeId(undefined);
    contextSolid.setActionError("");
    void contextSolid.refreshShowcasesQuietly();
    contextSolid.toastHost?.show(
      replaceSuccessMessageSolid(wasShellSolid),
      "success",
    );
  },
  findSwappedNodeSolid = async function findSwappedNodeSolid(
    contextSolid: ShowcaseNoteActionsContext,
    requestSolid: SwapRequest,
  ): Promise<DomainTypes.ShowcaseNode | undefined> {
    if (
      requestSolid.candidate.node_type === "note" &&
      requestSolid.candidate.note_id === requestSolid.noteId
    ) {
      return requestSolid.candidate;
    }
    const treeSolid = await getShowcaseTreeOrUndefinedSolid(
      contextSolid.showcaseId,
    );

    if (treeSolid === undefined) {
      return undefined;
    }
    contextSolid.setNodes(treeSolid.nodes);
    return findNodeByIdSolid(treeSolid.nodes, requestSolid.nodeId);
  },
  // A shell converts to a note; a note card swaps the note it presents. Both
  // Keep the node's id, parent, and position. A write that answers 200 without
  // Converting the node is not a success: adopt the server's tree so the canvas
  // Shows what the server actually holds before the mismatch is reported.
  swapNodeNoteSolid = async function swapNodeNoteSolid(
    contextSolid: ShowcaseNoteActionsContext,
    requestSolid: SwapNodeRequest,
  ): Promise<DomainTypes.ShowcaseNode> {
    const fromShellSolid = requestSolid.fromShell ?? false,
      nodeSolid = await writeSwappedNodeSolid(
        requestSolid.nodeId,
        requestSolid.noteId,
        fromShellSolid,
      ),
      replacedSolid = await findSwappedNodeSolid(contextSolid, {
        candidate: nodeSolid,
        nodeId: requestSolid.nodeId,
        noteId: requestSolid.noteId,
      });
    if (
      replacedSolid?.node_type !== "note" ||
      replacedSolid.note_id !== requestSolid.noteId
    ) {
      throw new Error(swapFailureMessageSolid(fromShellSolid));
    }
    contextSolid.replaceServerNode(replacedSolid);
    return replacedSolid;
  },
  performReplacementSolid = async function performReplacementSolid(
    contextSolid: ShowcaseNoteActionsContext,
    replacementSolid: ReplaceTarget,
  ): Promise<void> {
    const wasShellSolid = isCatalogEntrySolid(replacementSolid.target);

    try {
      await swapNodeNoteSolid(contextSolid, {
        fromShell: wasShellSolid,
        nodeId: replacementSolid.target.id,
        noteId: replacementSolid.noteId,
      });
      completeReplacementSolid(contextSolid, wasShellSolid);
    } catch (error) {
      contextSolid.reportActionError(
        error,
        replaceFailureMessageSolid(wasShellSolid),
      );
      throw error;
    }
  },
  handleReplaceNodeSolid = async function handleReplaceNodeSolid(
    contextSolid: ShowcaseNoteActionsContext,
    noteIdsSolid: readonly number[],
  ): Promise<void> {
    const replacementSolid = findReplaceTargetSolid(contextSolid, noteIdsSolid);

    if (!replacementSolid) {
      return;
    }
    await performReplacementSolid(contextSolid, replacementSolid);
  },
  revertSiblingSwapSolid = async function revertSiblingSwapSolid(
    contextSolid: ShowcaseNoteActionsContext,
    targetIdSolid: number,
    previousNoteIdSolid: number,
  ): Promise<void> {
    try {
      await swapNodeNoteSolid(contextSolid, {
        nodeId: targetIdSolid,
        noteId: previousNoteIdSolid,
      });
    } catch (error) {
      contextSolid.toastHost?.show(
        errorTextSolid(error, "Could not undo the replacement."),
        "danger",
      );
    }
  },
  showSiblingUndoToastSolid = function showSiblingUndoToastSolid(
    contextSolid: ShowcaseNoteActionsContext,
    replacementSolid: SiblingReplacement,
    messageSolid: string,
  ): void {
    contextSolid.toastHost?.show(messageSolid, "success", {
      label: "Undo",
      onClick: () => {
        void revertSiblingSwapSolid(
          contextSolid,
          replacementSolid.target.id,
          replacementSolid.previousNoteId,
        );
      },
    });
  },
  finishSiblingReplaceSolid = function finishSiblingReplaceSolid(
    contextSolid: ShowcaseNoteActionsContext,
    replacementSolid: SiblingReplacement,
  ): void {
    const { replacementLabel: replacementLabelSolid, oldLabel: oldLabelSolid } =
      siblingReplacementLabelsSolid(
        replacementSolid.target,
        replacementSolid.sibling,
      );

    contextSolid.setSiblingTrayNodeId(undefined);
    contextSolid.setActionError("");
    void contextSolid.refreshShowcasesQuietly();
    showSiblingUndoToastSolid(
      contextSolid,
      replacementSolid,
      `Replaced ${oldLabelSolid} with ${replacementLabelSolid}.`,
    );
  },
  findSiblingReplacementSolid = function findSiblingReplacementSolid(
    contextSolid: ShowcaseNoteActionsContext,
  ): SiblingReplaceTarget | undefined {
    const targetSolid = findNodeByIdSolid(
        contextSolid.nodesRef.current,
        contextSolid.siblingTrayNodeId,
      ),
      previousNoteIdSolid = targetSolid?.note_id;

    if (!targetSolid || previousNoteIdSolid === undefined) {
      return undefined;
    }
    return { previousNoteId: previousNoteIdSolid, target: targetSolid };
  },
  replaceSiblingNoteSolid = async function replaceSiblingNoteSolid(
    contextSolid: ShowcaseNoteActionsContext,
    replacementSolid: SiblingReplacement,
  ): Promise<void> {
    try {
      await swapNodeNoteSolid(contextSolid, {
        nodeId: replacementSolid.target.id,
        noteId: replacementSolid.sibling.id,
      });
      finishSiblingReplaceSolid(contextSolid, replacementSolid);
    } catch (error) {
      contextSolid.reportActionError(error, "Could not replace the note.");
    }
  },
  handleSiblingReplaceSolid = async function handleSiblingReplaceSolid(
    contextSolid: ShowcaseNoteActionsContext,
    siblingSolid: DomainTypes.Note,
  ): Promise<void> {
    const targetSolid = findSiblingReplacementSolid(contextSolid);

    if (!targetSolid) {
      return;
    }
    await replaceSiblingNoteSolid(contextSolid, {
      ...targetSolid,
      sibling: siblingSolid,
    });
  },
  createShowcaseNoteActionsSolid = function createShowcaseNoteActionsSolid(
    contextSolid: ShowcaseNoteActionsContext,
  ): ShowcaseNoteActions {
    return {
      handleReplaceNode: async (noteIdsSolid): Promise<void> =>
        handleReplaceNodeSolid(contextSolid, noteIdsSolid),
      handleSiblingReplace: async (siblingSolid): Promise<void> =>
        handleSiblingReplaceSolid(contextSolid, siblingSolid),
    };
  };

export default createShowcaseNoteActionsSolid;
