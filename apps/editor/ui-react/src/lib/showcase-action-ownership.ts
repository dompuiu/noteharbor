import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface NoteOwnershipOptions {
  readonly announce?: boolean;
  readonly nodeId?: number;
}

interface OwnershipFocusTarget {
  readonly nodeId: number | undefined;
  readonly role: "check" | "ownership";
}

interface OwnershipContext {
  readonly announce: boolean;
  readonly label: string;
  readonly previous: boolean;
  readonly targetNodeId: number | undefined;
}

interface OwnershipUpdate {
  readonly isOwned: boolean;
  readonly note: DomainTypes.Note;
  readonly options?: NoteOwnershipOptions;
  readonly setFocus: (target: OwnershipFocusTarget | undefined) => void;
}

interface OwnershipToggle {
  readonly isOwned: boolean;
  readonly nodeId?: number;
  readonly note: DomainTypes.Note | undefined;
  readonly setFocus: (target: OwnershipFocusTarget | undefined) => void;
}

interface ShowcaseOwnershipContext {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

const createShowcaseOwnershipActions = function createShowcaseOwnershipActions(
  context: ShowcaseOwnershipContext,
): {
  applyOwnershipToggle: (toggle: OwnershipToggle) => void;
} {
  const { nodes, refreshShowcasesQuietly, setNodes, toastHost } = context,
    { noteOwnershipRole } = showcaseActionHelpersModule,
    { showcaseNoteDisplayParts } = showcaseNoteLabelsModule,
    { errorText, noteOwnershipPayload } = showcaseScreenModule,
    { findNodeIdForNote, noteOwnedInTree, setNoteOwned } = showcaseTreeModule,
    { updateNote } = apiModule,
    ownershipContext = function ownershipContext(
      note: DomainTypes.Note,
      options: NoteOwnershipOptions,
    ): OwnershipContext {
      const { nodeId, announce = true } = options,
        previous = noteOwnedInTree(nodes, note.id) ?? note.owned,
        targetNodeId = nodeId ?? findNodeIdForNote(nodes, note.id);

      return {
        announce,
        label: showcaseNoteDisplayParts(note).join(" · ") || "Note",
        previous,
        targetNodeId,
      };
    },
    commitOwnershipUpdate = async function commitOwnershipUpdate(
      note: DomainTypes.Note,
      isOwned: boolean,
    ): Promise<void> {
      await updateNote(
        note.id,
        noteOwnershipPayload(note, isOwned),
        note.collection_id,
      );
      void refreshShowcasesQuietly();
    },
    showOwnershipToast = function showOwnershipToast(
      label: string,
      isOwned: boolean,
      undo: () => void,
    ): void {
      let text = "not owned";

      if (isOwned) {
        text = "owned";
      }

      toastHost?.current?.show(`${label} marked ${text}`, "success", {
        label: "Undo",
        onClick: undo,
      });
    },
    restoreOwnership = function restoreOwnership(
      noteId: number,
      isPrevious: boolean,
      error: unknown,
    ): void {
      setNodes((current) => setNoteOwned(current, noteId, isPrevious));
      toastHost?.current?.show(
        errorText(error, "Could not update ownership."),
        "danger",
      );
    },
    applyNoteOwnership = async function applyNoteOwnership({
      isOwned,
      note,
      options = {},
      setFocus,
    }: OwnershipUpdate): Promise<void> {
      const contextValue = ownershipContext(note, options),
        announceOwnership = function announceOwnership(): void {
          if (!contextValue.announce) {
            return;
          }

          showOwnershipToast(contextValue.label, isOwned, () => {
            void applyNoteOwnership({
              isOwned: contextValue.previous,
              note,
              options: {
                announce: false,
                nodeId: contextValue.targetNodeId,
              },
              setFocus,
            });
          });
        };

      setNodes((current) => setNoteOwned(current, note.id, isOwned));
      setFocus({
        nodeId: contextValue.targetNodeId,
        role: noteOwnershipRole(isOwned),
      });

      try {
        await commitOwnershipUpdate(note, isOwned);
        announceOwnership();
      } catch (error) {
        restoreOwnership(note.id, contextValue.previous, error);
      }
    },
    applyOwnershipToggle = function applyOwnershipToggle({
      isOwned,
      nodeId,
      note,
      setFocus,
    }: OwnershipToggle): void {
      if (note) {
        void applyNoteOwnership({
          isOwned,
          note,
          options: { nodeId },
          setFocus,
        });
      }
    };

  return { applyOwnershipToggle };
};

export default createShowcaseOwnershipActions;
