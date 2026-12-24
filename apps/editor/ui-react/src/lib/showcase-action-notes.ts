import type { Dispatch, SetStateAction } from "react";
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
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly showcaseId: number;
  readonly siblingTrayNodeId: number | undefined;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface ReplaceTarget {
  readonly noteId: number;
  readonly target: DomainTypes.ShowcaseNode;
}

interface ShowcaseNoteActions {
  readonly handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
  readonly handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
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
    getShowcaseTreeOrUndefined,
    replaceFailureMessage,
    replaceSuccessMessage,
    siblingReplacementLabels,
    swapFailureMessage,
    writeSwappedNode,
  } = showcaseActionHelpersModule,
  { errorText, findNodeById } = showcaseScreenModule,
  { isCatalogEntry } = showcaseTreeModule,
  findReplaceTarget = function findReplaceTarget(
    context: ShowcaseNoteActionsContext,
    noteIds: readonly number[],
  ): ReplaceTarget | undefined {
    if (context.replaceNodeId === undefined) {
      return undefined;
    }
    const target = findNodeById(
        context.nodesRef.current,
        context.replaceNodeId,
      ),
      noteId = noteIds.at(0);

    if (!target || noteId === undefined) {
      return undefined;
    }
    return { noteId, target };
  },
  completeReplacement = function completeReplacement(
    context: ShowcaseNoteActionsContext,
    wasShell: boolean,
  ): void {
    context.setReplaceNodeId(undefined);
    context.setActionError("");
    void context.refreshShowcasesQuietly();
    context.toastHost?.current?.show(
      replaceSuccessMessage(wasShell),
      "success",
    );
  },
  findSwappedNode = async function findSwappedNode(
    context: ShowcaseNoteActionsContext,
    request: SwapRequest,
  ): Promise<DomainTypes.ShowcaseNode | undefined> {
    if (
      request.candidate.node_type === "note" &&
      request.candidate.note_id === request.noteId
    ) {
      return request.candidate;
    }
    const tree = await getShowcaseTreeOrUndefined(context.showcaseId);

    if (tree === undefined) {
      return undefined;
    }
    context.setNodes(tree.nodes);
    return findNodeById(tree.nodes, request.nodeId);
  },
  // A shell converts to a note; a note card swaps the note it presents. Both
  // Keep the node's id, parent, and position. A write that answers 200 without
  // Converting the node is not a success: adopt the server's tree so the canvas
  // Shows what the server actually holds before the mismatch is reported.
  swapNodeNote = async function swapNodeNote(
    context: ShowcaseNoteActionsContext,
    request: SwapNodeRequest,
  ): Promise<DomainTypes.ShowcaseNode> {
    const fromShell = request.fromShell ?? false,
      node = await writeSwappedNode(request.nodeId, request.noteId, fromShell),
      replaced = await findSwappedNode(context, {
        candidate: node,
        nodeId: request.nodeId,
        noteId: request.noteId,
      });
    if (replaced?.node_type !== "note" || replaced.note_id !== request.noteId) {
      throw new Error(swapFailureMessage(fromShell));
    }
    context.replaceServerNode(replaced);
    return replaced;
  },
  performReplacement = async function performReplacement(
    context: ShowcaseNoteActionsContext,
    replacement: ReplaceTarget,
  ): Promise<void> {
    const wasShell = isCatalogEntry(replacement.target);

    try {
      await swapNodeNote(context, {
        fromShell: wasShell,
        nodeId: replacement.target.id,
        noteId: replacement.noteId,
      });
      completeReplacement(context, wasShell);
    } catch (error) {
      context.reportActionError(error, replaceFailureMessage(wasShell));
      throw error;
    }
  },
  handleReplaceNode = async function handleReplaceNode(
    context: ShowcaseNoteActionsContext,
    noteIds: readonly number[],
  ): Promise<void> {
    const replacement = findReplaceTarget(context, noteIds);

    if (!replacement) {
      return;
    }
    await performReplacement(context, replacement);
  },
  revertSiblingSwap = async function revertSiblingSwap(
    context: ShowcaseNoteActionsContext,
    targetId: number,
    previousNoteId: number,
  ): Promise<void> {
    try {
      await swapNodeNote(context, {
        nodeId: targetId,
        noteId: previousNoteId,
      });
    } catch (error) {
      context.toastHost?.current?.show(
        errorText(error, "Could not undo the replacement."),
        "danger",
      );
    }
  },
  showSiblingUndoToast = function showSiblingUndoToast(
    context: ShowcaseNoteActionsContext,
    replacement: SiblingReplacement,
    message: string,
  ): void {
    context.toastHost?.current?.show(message, "success", {
      label: "Undo",
      onClick: () => {
        void revertSiblingSwap(
          context,
          replacement.target.id,
          replacement.previousNoteId,
        );
      },
    });
  },
  finishSiblingReplace = function finishSiblingReplace(
    context: ShowcaseNoteActionsContext,
    replacement: SiblingReplacement,
  ): void {
    const { replacementLabel, oldLabel } = siblingReplacementLabels(
      replacement.target,
      replacement.sibling,
    );

    context.setSiblingTrayNodeId(undefined);
    context.setActionError("");
    void context.refreshShowcasesQuietly();
    showSiblingUndoToast(
      context,
      replacement,
      `Replaced ${oldLabel} with ${replacementLabel}.`,
    );
  },
  findSiblingReplacement = function findSiblingReplacement(
    context: ShowcaseNoteActionsContext,
  ): SiblingReplaceTarget | undefined {
    const target = findNodeById(
        context.nodesRef.current,
        context.siblingTrayNodeId,
      ),
      previousNoteId = target?.note_id;

    if (!target || previousNoteId === undefined) {
      return undefined;
    }
    return { previousNoteId, target };
  },
  replaceSiblingNote = async function replaceSiblingNote(
    context: ShowcaseNoteActionsContext,
    replacement: SiblingReplacement,
  ): Promise<void> {
    try {
      await swapNodeNote(context, {
        nodeId: replacement.target.id,
        noteId: replacement.sibling.id,
      });
      finishSiblingReplace(context, replacement);
    } catch (error) {
      context.reportActionError(error, "Could not replace the note.");
    }
  },
  handleSiblingReplace = async function handleSiblingReplace(
    context: ShowcaseNoteActionsContext,
    sibling: DomainTypes.Note,
  ): Promise<void> {
    const target = findSiblingReplacement(context);

    if (!target) {
      return;
    }
    await replaceSiblingNote(context, { ...target, sibling });
  },
  createShowcaseNoteActions = function createShowcaseNoteActions(
    context: ShowcaseNoteActionsContext,
  ): ShowcaseNoteActions {
    return {
      handleReplaceNode: async (noteIds): Promise<void> =>
        handleReplaceNode(context, noteIds),
      handleSiblingReplace: async (sibling): Promise<void> =>
        handleSiblingReplace(context, sibling),
    };
  };

export default createShowcaseNoteActions;
