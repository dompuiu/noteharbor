import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import errorsModule from "./errors";

interface WriteRepaintOptions {
  readonly onRepaintError: (message: string) => void;
  readonly onWriteError: (message: string) => void;
  readonly repaint: () => Promise<readonly DomainTypes.Note[]>;
  readonly write: () => Promise<unknown>;
}

interface TagsEditContext {
  readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly collectionId: number | undefined;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly setActionError: (message: string) => void;
  readonly setTagsError: Dispatch<SetStateAction<string>>;
  readonly setTagsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagsSaving: Dispatch<SetStateAction<boolean>>;
  readonly showToast: (message: LockedReactNode) => void;
  readonly tagsSaving: boolean;
}

interface OwnershipEditContext {
  readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly collectionId: number | undefined;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly ownershipSaving: boolean;
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly setActionError: (message: string) => void;
  readonly setOwnershipError: Dispatch<SetStateAction<string>>;
  readonly setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  readonly setOwnershipSaving: Dispatch<SetStateAction<boolean>>;
  readonly showToast: (message: LockedReactNode) => void;
}

interface OwnershipStart {
  readonly collectionId: number;
  readonly noteIds: readonly number[];
}

const { updateNotesOwned, updateNotesTags } = apiModule,
  { errorMessage } = errorsModule,
  noteSuffix = function noteSuffix(count: number): string {
    if (count === 1) {
      return "";
    }

    return "s";
  },
  ownershipLabel = function ownershipLabel(isOwned: boolean): string {
    if (isOwned) {
      return "owned";
    }

    return "unowned";
  },
  doesWriteAndRepaint = async function doesWriteAndRepaint({
    onRepaintError,
    onWriteError,
    repaint,
    write,
  }: WriteRepaintOptions): Promise<boolean> {
    try {
      await write();
    } catch (actionError) {
      // Keep the panel and its staged change so the collector can retry
      // Without rebuilding it.
      onWriteError(errorMessage(actionError));
      return false;
    }

    try {
      // Repaint from the server rather than patching the rows locally: the
      // Request may have created Tags this table has never seen.
      await repaint();
    } catch (error) {
      // The write landed; a failed repaint must not read as a failed write.
      onRepaintError(errorMessage(error));
    }

    return true;
  },
  finishTagsUpdate = function finishTagsUpdate(
    noteIds: readonly number[],
    context: TagsEditContext,
  ): void {
    context.setTagsOpen(false);
    context.setTagsSaving(false);
    context.showToast(
      `Tags updated on ${noteIds.length} note${noteSuffix(noteIds.length)}`,
    );
    requestAnimationFrame(() => context.bulkTagsButtonRef.current?.focus());
  },
  finishOwnershipUpdate = function finishOwnershipUpdate(
    noteIds: readonly number[],
    isOwned: boolean,
    context: OwnershipEditContext,
  ): void {
    context.setOwnershipOpen(false);
    context.setOwnershipSaving(false);
    context.showToast(
      `Marked ${noteIds.length} note${noteSuffix(noteIds.length)} as ${ownershipLabel(isOwned)}`,
    );
    requestAnimationFrame(() =>
      context.bulkOwnershipButtonRef.current?.focus(),
    );
  },
  applyNoteTagsChange = async function applyNoteTagsChange(
    {
      add,
      remove,
    }: { readonly add: readonly string[]; readonly remove: readonly string[] },
    context: TagsEditContext,
  ): Promise<void> {
    const { collectionId } = context,
      noteIds = context.selectedNotes.map((note) => note.id);

    if (
      collectionId === undefined ||
      context.tagsSaving ||
      (add.length === 0 && remove.length === 0)
    ) {
      return;
    }

    context.setTagsError("");
    context.setTagsSaving(true);

    if (
      !(await doesWriteAndRepaint({
        onRepaintError: context.setActionError,
        onWriteError: context.setTagsError,
        repaint: context.loadNotes,
        write: async () =>
          updateNotesTags({ add, collectionId, noteIds, remove }),
      }))
    ) {
      context.setTagsSaving(false);
      return;
    }

    finishTagsUpdate(noteIds, context);
  },
  startOwnershipChange = function startOwnershipChange(
    context: OwnershipEditContext,
  ): OwnershipStart | undefined {
    const { collectionId } = context,
      noteIds = context.selectedNotes.map((note) => note.id);

    if (
      collectionId === undefined ||
      context.ownershipSaving ||
      noteIds.length === 0
    ) {
      return undefined;
    }

    context.setActionError("");
    context.setOwnershipError("");
    context.setOwnershipSaving(true);
    return { collectionId, noteIds };
  },
  applyNoteOwnershipChange = async function applyNoteOwnershipChange(
    isOwned: boolean,
    context: OwnershipEditContext,
  ): Promise<void> {
    const start = startOwnershipChange(context);

    if (!start) {
      return;
    }

    {
      const updated = await doesWriteAndRepaint({
        onRepaintError: context.setActionError,
        onWriteError: context.setOwnershipError,
        repaint: context.loadNotes,
        write: async () =>
          updateNotesOwned(start.collectionId, start.noteIds, isOwned),
      });

      if (!updated) {
        context.setOwnershipSaving(false);
        return;
      }

      finishOwnershipUpdate(start.noteIds, isOwned, context);
    }
  },
  bulkNoteEditingActionsModule = {
    applyNoteOwnershipChange,
    applyNoteTagsChange,
    noteSuffix,
  };

export default bulkNoteEditingActionsModule;
