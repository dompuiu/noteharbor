import type {
  PendingReorder,
  ReorderSession,
} from "./use-table-reorder-session";
import type DomainTypes from "../types/domain";

interface RollbackUpdate {
  readonly notes: readonly DomainTypes.Note[];
  readonly pending: PendingReorder;
  readonly queued: PendingReorder | undefined;
}

interface SaveOutcome {
  readonly notes: readonly DomainTypes.Note[];
  readonly ok: boolean;
}

const readPendingReorder = function readPendingReorder(
    session: ReorderSession,
  ): PendingReorder | undefined {
    return session.pendingReorderRef.current;
  },
  updateRollbackAfterSave = function updateRollbackAfterSave(
    session: ReorderSession,
    update: RollbackUpdate,
  ): void {
    if (!update.queued) {
      Reflect.set(session.reorderRollbackRef, "current", undefined);
      return;
    }
    if (update.queued.collectionId === update.pending.collectionId) {
      // Move the baseline to what the server just acknowledged, so a later
      // Failure in the same burst cannot discard this save. A queued burst in
      // Another collection keeps its own baseline.
      Reflect.set(session.reorderRollbackRef, "current", {
        collectionId: update.pending.collectionId,
        notes: update.notes,
      });
    }
  },
  clearQueuedAfterFailure = function clearQueuedAfterFailure(
    session: ReorderSession,
    queued: PendingReorder | undefined,
    pending: PendingReorder,
  ): PendingReorder | undefined {
    // Drop what queued behind a failed save: that order was built on the
    // One just rolled back. A different collection's burst can survive — it
    // Did not share this rollback baseline.
    if (!queued || queued.collectionId === pending.collectionId) {
      Reflect.set(session.pendingReorderRef, "current", undefined);
      Reflect.set(session.reorderRollbackRef, "current", undefined);
      return undefined;
    }
    return queued;
  },
  reconcilePendingAfterSave = function reconcilePendingAfterSave(
    session: ReorderSession,
    result: SaveOutcome,
    pending: PendingReorder,
  ): void {
    let queued = readPendingReorder(session);
    if (result.ok) {
      updateRollbackAfterSave(session, {
        notes: result.notes,
        pending,
        queued,
      });
    } else {
      queued = clearQueuedAfterFailure(session, queued, pending);
    }
  },
  tableReorderReconcileModule = {
    readPendingReorder,
    reconcilePendingAfterSave,
  };

export default tableReorderReconcileModule;
