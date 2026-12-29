/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- The showcase-action-ownership module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { Setter } from "solid-js";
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
  readonly applyOwnershipToggle: (toggleSolid: OwnershipToggle) => void;
  /* jscpd:ignore-end */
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
    contextSolid: ShowcaseOwnershipContext,
    updateSolid: OwnershipUpdate,
  ) => Promise<void>;
  readonly ownership: OwnershipContext;
  readonly update: OwnershipUpdate;
}

interface ShowcaseOwnershipContext {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  readonly toastHost: UiTypes.ToastHandle | undefined;
}

const { noteOwnershipRole: noteOwnershipRoleSolid } =
    showcaseActionHelpersModule,
  { showcaseNoteDisplayParts: showcaseNoteDisplayPartsSolid } =
    showcaseNoteLabelsModule,
  {
    errorText: errorTextSolid,
    noteOwnershipPayload: noteOwnershipPayloadSolid,
  } = showcaseScreenModule,
  {
    findNodeIdForNote: findNodeIdForNoteSolid,
    noteOwnedInTree: noteOwnedInTreeSolid,
    setNoteOwned: setNoteOwnedSolid,
  } = showcaseTreeModule,
  { updateNote: updateNoteSolid } = apiModule,
  ownershipForSolid = function ownershipForSolid(
    contextSolid: ShowcaseOwnershipContext,
    noteSolid: DomainTypes.Note,
    optionsSolid: NoteOwnershipOptions,
  ): OwnershipContext {
    const { nodeId: nodeIdSolid, announce: announceSolid = true } =
        optionsSolid,
      previousSolid =
        noteOwnedInTreeSolid(contextSolid.nodes, noteSolid.id) ??
        noteSolid.owned,
      targetNodeIdSolid =
        nodeIdSolid ?? findNodeIdForNoteSolid(contextSolid.nodes, noteSolid.id);

    return {
      announce: announceSolid,
      label: showcaseNoteDisplayPartsSolid(noteSolid).join(" · ") || "Note",
      previous: previousSolid,
      targetNodeId: targetNodeIdSolid,
    };
  },
  commitOwnershipUpdateSolid = async function commitOwnershipUpdateSolid(
    contextSolid: ShowcaseOwnershipContext,
    noteSolid: DomainTypes.Note,
    isOwnedSolid: boolean,
  ): Promise<void> {
    await updateNoteSolid(
      noteSolid.id,
      noteOwnershipPayloadSolid(noteSolid, isOwnedSolid),
      noteSolid.collection_id,
    );
    void contextSolid.refreshShowcasesQuietly();
  },
  ownershipToastTextSolid = function ownershipToastTextSolid(
    isOwnedSolid: boolean,
  ): string {
    if (isOwnedSolid) {
      return "owned";
    }
    return "not owned";
  },
  showOwnershipToastSolid = function showOwnershipToastSolid(
    contextSolid: ShowcaseOwnershipContext,
    toastSolid: OwnershipToast,
  ): void {
    contextSolid.toastHost?.show(
      `${toastSolid.label} marked ${ownershipToastTextSolid(toastSolid.isOwned)}`,
      "success",
      { label: "Undo", onClick: toastSolid.undo },
    );
  },
  restoreOwnershipSolid = function restoreOwnershipSolid(
    contextSolid: ShowcaseOwnershipContext,
    restoreSolid: OwnershipRestore,
  ): void {
    contextSolid.setNodes((currentSolid) =>
      setNoteOwnedSolid(
        currentSolid,
        restoreSolid.noteId,
        restoreSolid.isPrevious,
      ),
    );
    contextSolid.toastHost?.show(
      errorTextSolid(restoreSolid.error, "Could not update ownership."),
      "danger",
    );
  },
  undoOwnershipUpdateSolid = function undoOwnershipUpdateSolid(
    contextSolid: ShowcaseOwnershipContext,
    announcementSolid: OwnershipAnnouncement,
  ): () => void {
    return (): void => {
      void announcementSolid.applyOwnership(contextSolid, {
        isOwned: announcementSolid.ownership.previous,
        note: announcementSolid.update.note,
        options: {
          announce: false,
          nodeId: announcementSolid.ownership.targetNodeId,
        },
        setFocus: announcementSolid.update.setFocus,
      });
    };
  },
  announceOwnershipChangeSolid = function announceOwnershipChangeSolid(
    contextSolid: ShowcaseOwnershipContext,
    announcementSolid: OwnershipAnnouncement,
  ): void {
    if (!announcementSolid.ownership.announce) {
      return;
    }
    showOwnershipToastSolid(contextSolid, {
      isOwned: announcementSolid.update.isOwned,
      label: announcementSolid.ownership.label,
      undo: undoOwnershipUpdateSolid(contextSolid, announcementSolid),
    });
  },
  applyOwnershipLocallySolid = function applyOwnershipLocallySolid(
    contextSolid: ShowcaseOwnershipContext,
    updateSolid: OwnershipUpdate,
    ownershipSolid: OwnershipContext,
  ): void {
    contextSolid.setNodes((currentSolid) =>
      setNoteOwnedSolid(currentSolid, updateSolid.note.id, updateSolid.isOwned),
    );
    updateSolid.setFocus({
      nodeId: ownershipSolid.targetNodeId,
      role: noteOwnershipRoleSolid(updateSolid.isOwned),
    });
  },
  applyOwnershipUpdateSolid = async function applyOwnershipUpdateSolid(
    contextSolid: ShowcaseOwnershipContext,
    announcementSolid: OwnershipAnnouncement,
  ): Promise<void> {
    try {
      await commitOwnershipUpdateSolid(
        contextSolid,
        announcementSolid.update.note,
        announcementSolid.update.isOwned,
      );
      announceOwnershipChangeSolid(contextSolid, announcementSolid);
    } catch (error) {
      restoreOwnershipSolid(contextSolid, {
        error,
        isPrevious: announcementSolid.ownership.previous,
        noteId: announcementSolid.update.note.id,
      });
    }
  },
  applyNoteOwnershipSolid = async function applyNoteOwnershipSolid(
    contextSolid: ShowcaseOwnershipContext,
    updateSolid: OwnershipUpdate,
  ): Promise<void> {
    const ownershipSolid = ownershipForSolid(
      contextSolid,
      updateSolid.note,
      updateSolid.options ?? {},
    );

    applyOwnershipLocallySolid(contextSolid, updateSolid, ownershipSolid);
    await applyOwnershipUpdateSolid(contextSolid, {
      applyOwnership: applyNoteOwnershipSolid,
      ownership: ownershipSolid,
      update: updateSolid,
    });
  },
  applyOwnershipToggleSolid = function applyOwnershipToggleSolid(
    contextSolid: ShowcaseOwnershipContext,
    toggleSolid: OwnershipToggle,
  ): void {
    if (toggleSolid.note) {
      void applyNoteOwnershipSolid(contextSolid, {
        isOwned: toggleSolid.isOwned,
        note: toggleSolid.note,
        options: { nodeId: toggleSolid.nodeId },
        setFocus: toggleSolid.setFocus,
      });
    }
  },
  createShowcaseOwnershipActionsSolid =
    function createShowcaseOwnershipActionsSolid(
      contextSolid: ShowcaseOwnershipContext,
    ): ShowcaseOwnershipActions {
      return {
        applyOwnershipToggle: (toggleSolid): void => {
          applyOwnershipToggleSolid(contextSolid, toggleSolid);
        },
      };
    };

export default createShowcaseOwnershipActionsSolid;
