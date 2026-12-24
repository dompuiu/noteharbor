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

interface ShowcaseOwnershipActions {
  readonly applyOwnershipToggle: (toggle: OwnershipToggle) => void;
}

interface OwnershipToast {
  readonly isOwned: boolean;
  readonly label: string;
  readonly undo: () => void;
}

interface OwnershipRestore {
  readonly error: unknown;
  readonly isPrevious: boolean;
  readonly noteId: number;
}

interface OwnershipAnnouncement {
  readonly applyOwnership: (
    context: ShowcaseOwnershipContext,
    update: OwnershipUpdate,
  ) => Promise<void>;
  readonly ownership: OwnershipContext;
  readonly update: OwnershipUpdate;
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

const { noteOwnershipRole } = showcaseActionHelpersModule,
  { showcaseNoteDisplayParts } = showcaseNoteLabelsModule,
  { errorText, noteOwnershipPayload } = showcaseScreenModule,
  { findNodeIdForNote, noteOwnedInTree, setNoteOwned } = showcaseTreeModule,
  { updateNote } = apiModule,
  ownershipFor = function ownershipFor(
    context: ShowcaseOwnershipContext,
    note: DomainTypes.Note,
    options: NoteOwnershipOptions,
  ): OwnershipContext {
    const { nodeId, announce = true } = options,
      previous = noteOwnedInTree(context.nodes, note.id) ?? note.owned,
      targetNodeId = nodeId ?? findNodeIdForNote(context.nodes, note.id);

    return {
      announce,
      label: showcaseNoteDisplayParts(note).join(" · ") || "Note",
      previous,
      targetNodeId,
    };
  },
  commitOwnershipUpdate = async function commitOwnershipUpdate(
    context: ShowcaseOwnershipContext,
    note: DomainTypes.Note,
    isOwned: boolean,
  ): Promise<void> {
    await updateNote(
      note.id,
      noteOwnershipPayload(note, isOwned),
      note.collection_id,
    );
    void context.refreshShowcasesQuietly();
  },
  ownershipToastText = function ownershipToastText(isOwned: boolean): string {
    if (isOwned) {
      return "owned";
    }
    return "not owned";
  },
  showOwnershipToast = function showOwnershipToast(
    context: ShowcaseOwnershipContext,
    toast: OwnershipToast,
  ): void {
    context.toastHost?.current?.show(
      `${toast.label} marked ${ownershipToastText(toast.isOwned)}`,
      "success",
      { label: "Undo", onClick: toast.undo },
    );
  },
  restoreOwnership = function restoreOwnership(
    context: ShowcaseOwnershipContext,
    restore: OwnershipRestore,
  ): void {
    context.setNodes((current) =>
      setNoteOwned(current, restore.noteId, restore.isPrevious),
    );
    context.toastHost?.current?.show(
      errorText(restore.error, "Could not update ownership."),
      "danger",
    );
  },
  undoOwnershipUpdate = function undoOwnershipUpdate(
    context: ShowcaseOwnershipContext,
    announcement: OwnershipAnnouncement,
  ): () => void {
    return (): void => {
      void announcement.applyOwnership(context, {
        isOwned: announcement.ownership.previous,
        note: announcement.update.note,
        options: {
          announce: false,
          nodeId: announcement.ownership.targetNodeId,
        },
        setFocus: announcement.update.setFocus,
      });
    };
  },
  announceOwnershipChange = function announceOwnershipChange(
    context: ShowcaseOwnershipContext,
    announcement: OwnershipAnnouncement,
  ): void {
    if (!announcement.ownership.announce) {
      return;
    }
    showOwnershipToast(context, {
      isOwned: announcement.update.isOwned,
      label: announcement.ownership.label,
      undo: undoOwnershipUpdate(context, announcement),
    });
  },
  applyOwnershipLocally = function applyOwnershipLocally(
    context: ShowcaseOwnershipContext,
    update: OwnershipUpdate,
    ownership: OwnershipContext,
  ): void {
    context.setNodes((current) =>
      setNoteOwned(current, update.note.id, update.isOwned),
    );
    update.setFocus({
      nodeId: ownership.targetNodeId,
      role: noteOwnershipRole(update.isOwned),
    });
  },
  applyOwnershipUpdate = async function applyOwnershipUpdate(
    context: ShowcaseOwnershipContext,
    announcement: OwnershipAnnouncement,
  ): Promise<void> {
    try {
      await commitOwnershipUpdate(
        context,
        announcement.update.note,
        announcement.update.isOwned,
      );
      announceOwnershipChange(context, announcement);
    } catch (error) {
      restoreOwnership(context, {
        error,
        isPrevious: announcement.ownership.previous,
        noteId: announcement.update.note.id,
      });
    }
  },
  applyNoteOwnership = async function applyNoteOwnership(
    context: ShowcaseOwnershipContext,
    update: OwnershipUpdate,
  ): Promise<void> {
    const ownership = ownershipFor(context, update.note, update.options ?? {});

    applyOwnershipLocally(context, update, ownership);
    await applyOwnershipUpdate(context, {
      applyOwnership: applyNoteOwnership,
      ownership,
      update,
    });
  },
  applyOwnershipToggle = function applyOwnershipToggle(
    context: ShowcaseOwnershipContext,
    toggle: OwnershipToggle,
  ): void {
    if (toggle.note) {
      void applyNoteOwnership(context, {
        isOwned: toggle.isOwned,
        note: toggle.note,
        options: { nodeId: toggle.nodeId },
        setFocus: toggle.setFocus,
      });
    }
  },
  createShowcaseOwnershipActions = function createShowcaseOwnershipActions(
    context: ShowcaseOwnershipContext,
  ): ShowcaseOwnershipActions {
    return {
      applyOwnershipToggle: (toggle): void => {
        applyOwnershipToggle(context, toggle);
      },
    };
  };

export default createShowcaseOwnershipActions;
