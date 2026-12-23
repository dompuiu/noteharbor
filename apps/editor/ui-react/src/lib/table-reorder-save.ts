import type {
  PendingReorder,
  ReorderSession,
} from "./use-table-reorder-session";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import tableReorderHelpersModule from "./table-reorder-helpers";

interface ReorderSaverOptions {
  readonly collectionId: number | undefined;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly session: ReorderSession;
}

interface ReorderSaver {
  readonly commitOrder: (
    nextNotes: readonly DomainTypes.Note[],
    movedNoteId: number | undefined,
    options?: {
      readonly positionNoteId?: number;
      readonly offerUndo?: boolean;
    },
  ) => Promise<void>;
  readonly handleUndoReorder: () => void;
  readonly scheduleReorderSave: () => void;
}

const { reorderNotes: saveNotesOrder } = apiModule,
  { clearTimer } = tableReorderHelpersModule,
  REORDER_SAVE_DEBOUNCE_MS = 250,
  createReorderSaver = function createReorderSaver({
    collectionId,
    notesRef,
    session,
  }: ReorderSaverOptions): ReorderSaver {
    const {
        applyPersistedNotes,
        applyReorderLocally,
        pendingReorderRef: pendingReorderReference,
        reorderLoading,
        reorderRollbackRef: reorderRollbackReference,
        reorderSaveInFlightRef: reorderSaveInFlightReference,
        reorderSaveTimerRef: reorderSaveTimerReference,
        reorderUndo,
        reorderUndoAvailable,
        rollbackPersistedNotes,
        setReorderLoading,
      } = session,
      // Reads the ref fresh: an assignment inside this module narrows the ref's
      // Type to `undefined` across awaits, which the queued-save hand-off must escape.
      readPendingReorder = function readPendingReorder():
        | PendingReorder
        | undefined {
        return pendingReorderReference.current;
      },
      updateRollbackAfterSave = function updateRollbackAfterSave({
        notes,
        pending,
        queued,
      }: {
        readonly notes: readonly DomainTypes.Note[];
        readonly pending: PendingReorder;
        readonly queued: PendingReorder | undefined;
      }): void {
        if (!queued) {
          Reflect.set(reorderRollbackReference, "current", undefined);
          return;
        }
        if (queued.collectionId === pending.collectionId) {
          // Move the baseline to what the server just acknowledged, so a later
          // Failure in the same burst cannot discard this save. A queued burst in
          // Another collection keeps its own baseline.
          Reflect.set(reorderRollbackReference, "current", {
            collectionId: pending.collectionId,
            notes,
          });
        }
      },
      clearQueuedAfterFailure = function clearQueuedAfterFailure(
        queued: PendingReorder | undefined,
        pending: PendingReorder,
      ): PendingReorder | undefined {
        // Drop what queued behind a failed save: that order was built on the
        // One just rolled back. A different collection's burst can survive — it
        // Did not share this rollback baseline.
        if (!queued || queued.collectionId === pending.collectionId) {
          Reflect.set(pendingReorderReference, "current", undefined);
          Reflect.set(reorderRollbackReference, "current", undefined);
          return undefined;
        }
        return queued;
      },
      reconcilePendingAfterSave = function reconcilePendingAfterSave(
        result: {
          readonly notes: readonly DomainTypes.Note[];
          readonly ok: boolean;
        },
        pending: PendingReorder,
      ): void {
        let queued = readPendingReorder();

        if (result.ok) {
          updateRollbackAfterSave({ notes: result.notes, pending, queued });
        } else {
          queued = clearQueuedAfterFailure(queued, pending);
        }
      },
      // The one save path shared by a drag, a keyboard move, the menu and Undo,
      // Including the one rollback: a rejection restores the order from before
      // The change. The result carries the acknowledged order so a burst can move
      // Its rollback baseline forward after each successful save.
      persistReorder = async function persistReorder(
        reorderedNotes: readonly DomainTypes.Note[],
        previousNotes: readonly DomainTypes.Note[],
        {
          offerUndo = true,
          ownerCollectionId,
          positionNoteId,
        }: {
          readonly offerUndo?: boolean;
          readonly ownerCollectionId: number;
          readonly positionNoteId?: number;
        },
      ): Promise<{ notes: readonly DomainTypes.Note[]; ok: boolean }> {
        setReorderLoading(true);
        let outcome: { notes: readonly DomainTypes.Note[]; ok: boolean } = {
          notes: previousNotes,
          ok: false,
        };

        try {
          const payload = await saveNotesOrder(
            reorderedNotes.map((note) => note.id),
            ownerCollectionId,
          );

          applyPersistedNotes({
            notes: payload.notes,
            offerUndo,
            ownerCollectionId,
            positionNoteId,
            previousNotes,
          });

          outcome = { notes: payload.notes, ok: true };
        } catch (reorderError) {
          rollbackPersistedNotes(
            ownerCollectionId,
            previousNotes,
            reorderError,
          );
        }

        setReorderLoading(false);
        return outcome;
      },
      finishPendingSave = async function finishPendingSave(
        pending: PendingReorder,
      ): Promise<void> {
        const rollbackNotes =
            reorderRollbackReference.current?.notes ?? pending.notes,
          result = await persistReorder(pending.notes, rollbackNotes, {
            ownerCollectionId: pending.collectionId,
            positionNoteId: pending.positionNoteId,
          });

        Reflect.set(reorderSaveInFlightReference, "current", false);
        reconcilePendingAfterSave(result, pending);
      },
      schedulePendingFlush = function schedulePendingFlush(
        onFlush: () => Promise<void>,
      ): void {
        clearTimer(reorderSaveTimerReference.current);
        Reflect.set(
          reorderSaveTimerReference,
          "current",
          setTimeout(() => {
            Reflect.set(reorderSaveTimerReference, "current", undefined);
            void onFlush();
          }, REORDER_SAVE_DEBOUNCE_MS),
        );
      },
      flushPendingReorder =
        async function flushPendingReorder(): Promise<void> {
          const pending = pendingReorderReference.current;

          if (reorderSaveInFlightReference.current || !pending) {
            return;
          }

          Reflect.set(pendingReorderReference, "current", undefined);
          Reflect.set(reorderSaveInFlightReference, "current", true);
          await finishPendingSave(pending);

          if (readPendingReorder() === undefined) {
            return;
          }
          schedulePendingFlush(flushPendingReorder);
        },
      scheduleReorderSave = function scheduleReorderSave(): void {
        schedulePendingFlush(flushPendingReorder);
      },
      // A drag is one step with its own drop feedback, so it saves at once rather
      // Than waiting for a burst to settle.
      commitOrder = async function commitOrder(
        nextNotes: readonly DomainTypes.Note[],
        movedNoteId: number | undefined,
        {
          positionNoteId = movedNoteId,
          offerUndo = true,
        }: {
          readonly positionNoteId?: number;
          readonly offerUndo?: boolean;
        } = {},
      ): Promise<void> {
        if (collectionId === undefined) {
          return;
        }

        const previousNotes =
          reorderRollbackReference.current?.notes ?? notesRef.current;

        clearTimer(reorderSaveTimerReference.current);
        Reflect.set(reorderSaveTimerReference, "current", undefined);
        Reflect.set(pendingReorderReference, "current", undefined);
        Reflect.set(reorderRollbackReference, "current", undefined);

        {
          const reorderedNotes = applyReorderLocally(nextNotes, movedNoteId);

          await persistReorder(reorderedNotes, previousNotes, {
            offerUndo,
            ownerCollectionId: collectionId,
            positionNoteId,
          });
        }
      },
      // Undo saves the one order the footer offers, through the same commit path
      // And with no second offer behind it: a single step back, never a stack.
      handleUndoReorder = function handleUndoReorder(): void {
        if (
          reorderLoading ||
          pendingReorderReference.current ||
          !reorderUndoAvailable ||
          !reorderUndo
        ) {
          return;
        }

        void commitOrder(reorderUndo.previousNotes, reorderUndo.noteId, {
          offerUndo: false,
        });
      };

    return { commitOrder, handleUndoReorder, scheduleReorderSave };
  };

export default createReorderSaver;
