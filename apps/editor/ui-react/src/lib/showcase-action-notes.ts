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

const createShowcaseNoteActions = function createShowcaseNoteActions(
  context: ShowcaseNoteActionsContext,
): {
  handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
  handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
} {
  const {
      nodesRef,
      refreshShowcasesQuietly,
      replaceNodeId,
      replaceServerNode,
      reportActionError,
      setActionError,
      setNodes,
      setReplaceNodeId,
      setSiblingTrayNodeId,
      showcaseId,
      siblingTrayNodeId,
      toastHost,
    } = context,
    {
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
      noteIds: readonly number[],
    ): ReplaceTarget | undefined {
      if (replaceNodeId === undefined) {
        return undefined;
      }

      const target = findNodeById(nodesRef.current, replaceNodeId),
        noteId = noteIds.at(0);

      if (!target || noteId === undefined) {
        return undefined;
      }

      return { noteId, target };
    },
    completeReplacement = function completeReplacement(
      wasShell: boolean,
    ): void {
      setReplaceNodeId(undefined);
      setActionError("");
      void refreshShowcasesQuietly();
      toastHost?.current?.show(replaceSuccessMessage(wasShell), "success");
    },
    findSwappedNode = async function findSwappedNode(
      nodeId: number,
      noteId: number,
      candidate: DomainTypes.ShowcaseNode,
    ): Promise<DomainTypes.ShowcaseNode | undefined> {
      if (candidate.node_type === "note" && candidate.note_id === noteId) {
        return candidate;
      }

      const tree = await getShowcaseTreeOrUndefined(showcaseId);

      if (tree === undefined) {
        return undefined;
      }

      setNodes(tree.nodes);

      return findNodeById(tree.nodes, nodeId);
    },
    // A shell converts to a note; a note card swaps the note it presents. Both
    // Keep the node's id, parent, and position. A write that answers 200 without
    // Converting the node is not a success: adopt the server's tree so the canvas
    // Shows what the server actually holds before the mismatch is reported.
    swapNodeNote = async function swapNodeNote(
      nodeId: number,
      noteId: number,
      { fromShell = false }: { readonly fromShell?: boolean } = {},
    ): Promise<DomainTypes.ShowcaseNode> {
      const node = await writeSwappedNode(nodeId, noteId, fromShell),
        replaced = await findSwappedNode(nodeId, noteId, node);

      if (replaced?.node_type !== "note" || replaced.note_id !== noteId) {
        throw new Error(swapFailureMessage(fromShell));
      }

      replaceServerNode(replaced);
      return replaced;
    },
    handleReplaceNode = async function handleReplaceNode(
      noteIds: readonly number[],
    ): Promise<void> {
      const replacement = findReplaceTarget(noteIds);

      if (!replacement) {
        return;
      }

      {
        const wasShell = isCatalogEntry(replacement.target);

        try {
          await swapNodeNote(replacement.target.id, replacement.noteId, {
            fromShell: wasShell,
          });
          completeReplacement(wasShell);
        } catch (error) {
          reportActionError(error, replaceFailureMessage(wasShell));
          throw error;
        }
      }
    },
    revertSiblingSwap = async function revertSiblingSwap(
      targetId: number,
      previousNoteId: number,
    ): Promise<void> {
      try {
        await swapNodeNote(targetId, previousNoteId);
      } catch (error) {
        toastHost?.current?.show(
          errorText(error, "Could not undo the replacement."),
          "danger",
        );
      }
    },
    finishSiblingReplace = function finishSiblingReplace(
      target: DomainTypes.ShowcaseNode,
      previousNoteId: number,
      sibling: DomainTypes.Note,
    ): void {
      const { replacementLabel, oldLabel } = siblingReplacementLabels(
        target,
        sibling,
      );

      setSiblingTrayNodeId(undefined);
      setActionError("");
      void refreshShowcasesQuietly();
      toastHost?.current?.show(
        `Replaced ${oldLabel} with ${replacementLabel}.`,
        "success",
        {
          label: "Undo",
          onClick: () => {
            void revertSiblingSwap(target.id, previousNoteId);
          },
        },
      );
    },
    handleSiblingReplace = async function handleSiblingReplace(
      sibling: DomainTypes.Note,
    ): Promise<void> {
      const target = findNodeById(nodesRef.current, siblingTrayNodeId),
        previousNoteId = target?.note_id;

      if (!target || previousNoteId === undefined) {
        return;
      }

      try {
        await swapNodeNote(target.id, sibling.id);
        finishSiblingReplace(target, previousNoteId, sibling);
      } catch (error) {
        reportActionError(error, "Could not replace the note.");
      }
    };

  return { handleReplaceNode, handleSiblingReplace };
};

export default createShowcaseNoteActions;
