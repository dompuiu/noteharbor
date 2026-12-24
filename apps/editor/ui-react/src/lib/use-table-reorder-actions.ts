import noteRunsModule, { type NoteRun } from "./note-runs";
import type DomainTypes from "../types/domain";
import tableReorderHelpersModule from "./table-reorder-helpers";

interface PendingState {
  readonly notes: readonly DomainTypes.Note[];
  readonly collectionId: number;
  readonly positionNoteId: number;
}

interface RollbackState {
  readonly notes: readonly DomainTypes.Note[];
  readonly collectionId: number;
}

interface ReorderOptions {
  readonly collectionId: number | undefined;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
}

interface ReorderSession {
  readonly announceReorderBlock: (message: string | undefined) => void;
  readonly applyReorderLocally: (
    nextNotes: readonly DomainTypes.Note[],
    movedNoteId: number | undefined,
  ) => readonly DomainTypes.Note[];
  readonly canReorder: boolean;
  readonly pendingReorderRef: LockedReferenceObject<PendingState | undefined>;
  readonly reorderRollbackRef: LockedReferenceObject<RollbackState | undefined>;
}

interface ReorderSaver {
  readonly commitOrder: (
    nextNotes: readonly DomainTypes.Note[],
    movedNoteId: number | undefined,
    options?: {
      readonly offerUndo?: boolean;
      readonly positionNoteId?: number;
    },
  ) => Promise<void>;
  readonly scheduleReorderSave: () => void;
}

interface ReorderScope {
  readonly options: ReorderOptions;
  readonly saver: ReorderSaver;
  readonly session: ReorderSession;
}

interface KeyboardRequest {
  readonly currentNotes: readonly DomainTypes.Note[];
  readonly direction: number;
  readonly focusNoteId: number | undefined;
  readonly ownerCollectionId: number;
  readonly run: NoteRun;
}

interface ManualReorderRequest {
  readonly draggedNoteId: number | undefined;
  readonly placement: "after" | "before";
  readonly targetNoteId: number | undefined;
}

// The order controller's local change, keyboard burst queue and drag commit.
const { moveNotesRun, rowRunAt, selectedRunFor } = noteRunsModule,
  { reorderForManualDrop, resolveKeyboardRun } = tableReorderHelpersModule,
  holdKeyboardRollback = function holdKeyboardRollback(
    scope: ReorderScope,
    request: KeyboardRequest,
  ): void {
    if (scope.session.reorderRollbackRef.current) {
      return;
    }
    Reflect.set(scope.session.reorderRollbackRef, "current", {
      collectionId: request.ownerCollectionId,
      notes: request.currentNotes,
    });
  },
  applyQueuedKeyboardReorder = function applyQueuedKeyboardReorder(
    scope: ReorderScope,
    request: KeyboardRequest,
    nextNotes: readonly DomainTypes.Note[],
  ): void {
    holdKeyboardRollback(scope, request);
    const reorderedNotes = scope.session.applyReorderLocally(
      nextNotes,
      request.focusNoteId,
    );

    Reflect.set(scope.session.pendingReorderRef, "current", {
      collectionId: request.ownerCollectionId,
      notes: reorderedNotes,
      positionNoteId: request.currentNotes[request.run.start].id,
    });
  },
  isQueueKeyboardReorder = function isQueueKeyboardReorder(
    scope: ReorderScope,
    request: KeyboardRequest,
  ): boolean {
    const nextNotes = moveNotesRun(
      request.currentNotes,
      request.run,
      request.direction,
    );

    if (!nextNotes) {
      return false;
    }
    applyQueuedKeyboardReorder(scope, request, nextNotes);
    return true;
  },
  resolveReorderKeyboardTarget = function resolveReorderKeyboardTarget(
    scope: ReorderScope,
  ): ReturnType<typeof resolveKeyboardRun> {
    return resolveKeyboardRun({
      announceReorderBlock: scope.session.announceReorderBlock,
      currentNotes: scope.options.notesRef.current,
      focusedRowIdRef: scope.options.focusedRowIdRef,
      selectedIds: scope.options.selectedIdsRef.current,
    });
  },
  resolveKeyboardRequest = function resolveKeyboardRequest(
    scope: ReorderScope,
    direction: number,
  ): KeyboardRequest | undefined {
    if (scope.options.collectionId === undefined) {
      return undefined;
    }
    const target = resolveReorderKeyboardTarget(scope);

    if (!target) {
      return undefined;
    }
    return {
      currentNotes: scope.options.notesRef.current,
      direction,
      focusNoteId: target.focusNoteId,
      ownerCollectionId: scope.options.collectionId,
      run: target.run,
    };
  },
  handleKeyboardReorderNow = function handleKeyboardReorderNow(
    scope: ReorderScope,
    direction: number,
  ): void {
    const request = resolveKeyboardRequest(scope, direction);

    if (!request) {
      return;
    }
    if (isQueueKeyboardReorder(scope, request)) {
      scope.saver.scheduleReorderSave();
    }
  },
  getRowReorderNotes = function getRowReorderNotes(
    currentNotes: readonly DomainTypes.Note[],
    index: number,
    direction: number,
  ): readonly DomainTypes.Note[] | undefined {
    if (index === -1) {
      return undefined;
    }
    return moveNotesRun(currentNotes, rowRunAt(currentNotes, index), direction);
  },
  handleRowReorderNow = function handleRowReorderNow(
    scope: ReorderScope,
    noteId: number,
    direction: number,
  ): void {
    const currentNotes = scope.options.notesRef.current,
      index = currentNotes.findIndex((note) => note.id === noteId),
      nextNotes = getRowReorderNotes(currentNotes, index, direction);

    if (nextNotes) {
      void scope.saver.commitOrder(nextNotes, noteId);
    }
  },
  handleSelectionReorderNow = function handleSelectionReorderNow(
    scope: ReorderScope,
    direction: number,
  ): void {
    if (!scope.session.canReorder) {
      return;
    }
    const currentNotes = scope.options.notesRef.current,
      run = selectedRunFor(
        currentNotes,
        new Set(scope.options.selectedIdsRef.current),
      ),
      nextNotes = moveNotesRun(currentNotes, run, direction);
    if (!nextNotes || !run) {
      return;
    }
    void scope.saver.commitOrder(nextNotes, undefined, {
      positionNoteId: currentNotes[run.start].id,
    });
  },
  handleManualReorder = async function handleManualReorder(
    scope: ReorderScope,
    request: ManualReorderRequest,
  ): Promise<void> {
    if (!scope.session.canReorder || request.draggedNoteId === undefined) {
      return;
    }
    const nextNotes = reorderForManualDrop({
      currentNotes: scope.options.notesRef.current,
      draggedNoteId: request.draggedNoteId,
      placement: request.placement,
      targetNoteId: request.targetNoteId,
    });

    if (!nextNotes) {
      return;
    }
    await scope.saver.commitOrder(nextNotes, request.draggedNoteId);
  },
  reorderActionsModule = {
    handleKeyboardReorderNow,
    handleManualReorder,
    handleRowReorderNow,
    handleSelectionReorderNow,
  };

export default reorderActionsModule;
