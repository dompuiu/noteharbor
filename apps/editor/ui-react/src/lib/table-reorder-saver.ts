import type {
  PendingReorder,
  ReorderSession,
} from "./use-table-reorder-session";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import tableReorderHelpersModule from "./table-reorder-helpers";
import tableReorderReconcileModule from "./table-reorder-reconcile";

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

interface ReorderPersistRequest {
  readonly offerUndo: boolean;
  readonly ownerCollectionId: number;
  readonly positionNoteId: number | undefined;
  readonly previousNotes: readonly DomainTypes.Note[];
  readonly reorderedNotes: readonly DomainTypes.Note[];
}

interface SaveOutcome {
  readonly notes: readonly DomainTypes.Note[];
  readonly ok: boolean;
}

interface CommitOrderRequest {
  readonly movedNoteId: number | undefined;
  readonly nextNotes: readonly DomainTypes.Note[];
  readonly offerUndo: boolean;
  readonly positionNoteId: number | undefined;
}

interface ReorderCommitOptions {
  readonly offerUndo?: boolean;
  readonly positionNoteId?: number;
}

const { reorderNotes: saveNotesOrder } = apiModule,
  { clearTimer } = tableReorderHelpersModule,
  { readPendingReorder, reconcilePendingAfterSave } =
    tableReorderReconcileModule,
  REORDER_SAVE_DEBOUNCE_MS = 250,
  saveReorderedNotes = async function saveReorderedNotes(
    reorderedNotes: readonly DomainTypes.Note[],
    ownerCollectionId: number,
  ): Promise<readonly DomainTypes.Note[]> {
    const payload = await saveNotesOrder(
      reorderedNotes.map((note) => note.id),
      ownerCollectionId,
    );
    return payload.notes;
  },
  applySavedOrder = function applySavedOrder(
    session: ReorderSession,
    request: ReorderPersistRequest,
    notes: readonly DomainTypes.Note[],
  ): void {
    session.applyPersistedNotes({
      notes,
      offerUndo: request.offerUndo,
      ownerCollectionId: request.ownerCollectionId,
      positionNoteId: request.positionNoteId,
      previousNotes: request.previousNotes,
    });
  },
  rollbackFailedSave = function rollbackFailedSave(
    session: ReorderSession,
    request: ReorderPersistRequest,
    reorderError: unknown,
  ): SaveOutcome {
    session.rollbackPersistedNotes(
      request.ownerCollectionId,
      request.previousNotes,
      reorderError,
    );
    return { notes: request.previousNotes, ok: false };
  },
  attemptSaveOrder = async function attemptSaveOrder(
    session: ReorderSession,
    request: ReorderPersistRequest,
  ): Promise<SaveOutcome> {
    try {
      const notes = await saveReorderedNotes(
        request.reorderedNotes,
        request.ownerCollectionId,
      );
      applySavedOrder(session, request, notes);
      return { notes, ok: true };
    } catch (reorderError) {
      return rollbackFailedSave(session, request, reorderError);
    }
  },
  persistReorder = async function persistReorder(
    session: ReorderSession,
    request: ReorderPersistRequest,
  ): Promise<SaveOutcome> {
    session.setReorderLoading(true);
    const outcome = await attemptSaveOrder(session, request);
    session.setReorderLoading(false);
    return outcome;
  },
  finishPendingSave = async function finishPendingSave(
    session: ReorderSession,
    pending: PendingReorder,
  ): Promise<void> {
    const rollbackNotes =
        session.reorderRollbackRef.current?.notes ?? pending.notes,
      result = await persistReorder(session, {
        offerUndo: true,
        ownerCollectionId: pending.collectionId,
        positionNoteId: pending.positionNoteId,
        previousNotes: rollbackNotes,
        reorderedNotes: pending.notes,
      });
    Reflect.set(session.reorderSaveInFlightRef, "current", false);
    reconcilePendingAfterSave(session, result, pending);
  },
  schedulePendingFlush = function schedulePendingFlush(
    session: ReorderSession,
    onFlush: () => Promise<void>,
  ): void {
    clearTimer(session.reorderSaveTimerRef.current);
    Reflect.set(
      session.reorderSaveTimerRef,
      "current",
      setTimeout(() => {
        Reflect.set(session.reorderSaveTimerRef, "current", undefined);
        void onFlush();
      }, REORDER_SAVE_DEBOUNCE_MS),
    );
  },
  flushPendingReorder = async function flushPendingReorder(
    session: ReorderSession,
  ): Promise<void> {
    const pending = session.pendingReorderRef.current;
    if (session.reorderSaveInFlightRef.current || !pending) {
      return;
    }
    Reflect.set(session.pendingReorderRef, "current", undefined);
    Reflect.set(session.reorderSaveInFlightRef, "current", true);
    await finishPendingSave(session, pending);
    if (readPendingReorder(session) === undefined) {
      return;
    }
    schedulePendingFlush(session, async () => {
      await flushPendingReorder(session);
    });
  },
  createScheduleReorderSave = function createScheduleReorderSave(
    session: ReorderSession,
  ): () => void {
    return function scheduleReorderSave(): void {
      schedulePendingFlush(session, async () => {
        await flushPendingReorder(session);
      });
    };
  },
  resetPendingState = function resetPendingState(
    session: ReorderSession,
  ): void {
    clearTimer(session.reorderSaveTimerRef.current);
    Reflect.set(session.reorderSaveTimerRef, "current", undefined);
    Reflect.set(session.pendingReorderRef, "current", undefined);
    Reflect.set(session.reorderRollbackRef, "current", undefined);
  },
  takePreviousRollbackNotes = function takePreviousRollbackNotes(
    options: ReorderSaverOptions,
  ): readonly DomainTypes.Note[] {
    const previousNotes =
      options.session.reorderRollbackRef.current?.notes ??
      options.notesRef.current;
    resetPendingState(options.session);
    return previousNotes;
  },
  prepareCommit = function prepareCommit(
    options: ReorderSaverOptions,
    request: CommitOrderRequest,
  ): ReorderPersistRequest | undefined {
    if (options.collectionId === undefined) {
      return undefined;
    }
    const previousNotes = takePreviousRollbackNotes(options),
      reorderedNotes = options.session.applyReorderLocally(
        request.nextNotes,
        request.movedNoteId,
      );
    return {
      offerUndo: request.offerUndo,
      ownerCollectionId: options.collectionId,
      positionNoteId: request.positionNoteId,
      previousNotes,
      reorderedNotes,
    };
  },
  runCommitOrder = async function runCommitOrder(
    options: ReorderSaverOptions,
    request: CommitOrderRequest,
  ): Promise<void> {
    const persistRequest = prepareCommit(options, request);
    if (!persistRequest) {
      return;
    }
    await persistReorder(options.session, persistRequest);
  },
  createCommitOrder = function createCommitOrder(
    options: ReorderSaverOptions,
  ): ReorderSaver["commitOrder"] {
    return async function commitOrder(
      nextNotes: readonly DomainTypes.Note[],
      movedNoteId: number | undefined,
      commitOptions: ReorderCommitOptions = {},
    ): Promise<void> {
      await runCommitOrder(options, {
        movedNoteId,
        nextNotes,
        offerUndo: commitOptions.offerUndo ?? true,
        positionNoteId: commitOptions.positionNoteId ?? movedNoteId,
      });
    };
  },
  canUndoReorder = function canUndoReorder(
    options: ReorderSaverOptions,
  ): boolean {
    return (
      !options.session.reorderLoading &&
      !options.session.pendingReorderRef.current &&
      options.session.reorderUndoAvailable &&
      options.session.reorderUndo !== undefined
    );
  },
  createUndoHandler = function createUndoHandler(
    options: ReorderSaverOptions,
    commitOrder: ReorderSaver["commitOrder"],
  ): () => void {
    return function handleUndoReorder(): void {
      const undo = options.session.reorderUndo;
      if (!canUndoReorder(options) || !undo) {
        return;
      }
      void commitOrder(undo.previousNotes, undo.noteId, {
        offerUndo: false,
      });
    };
  },
  createReorderSaver = function createReorderSaver(
    options: ReorderSaverOptions,
  ): ReorderSaver {
    const commitOrder = createCommitOrder(options);
    return {
      commitOrder,
      handleUndoReorder: createUndoHandler(options, commitOrder),
      scheduleReorderSave: createScheduleReorderSave(options.session),
    };
  },
  tableReorderSaverModule = {
    createReorderSaver,
  };

export default tableReorderSaverModule;
