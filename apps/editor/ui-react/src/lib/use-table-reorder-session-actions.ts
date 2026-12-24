import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import noteRunsModule from "./note-runs";
import tableReorderHelpersModule from "./table-reorder-helpers";

type TimerHandle = Readonly<ReturnType<typeof setTimeout>>;
interface UndoState {
  readonly committedIds: readonly number[];
  readonly noteId: number;
  readonly position: number;
  readonly previousNotes: readonly DomainTypes.Note[];
}

interface PendingState {
  readonly notes: readonly DomainTypes.Note[];
  readonly collectionId: number;
  readonly positionNoteId: number;
}

interface RollbackState {
  readonly notes: readonly DomainTypes.Note[];
  readonly collectionId: number;
}

interface SessionOptions {
  readonly focusRowByNoteId: (noteId: number) => void;
  readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly setActionError: (message: string) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
}

interface SessionState {
  readonly announcementTimerReference: LockedReferenceObject<
    TimerHandle | undefined
  >;
  readonly canReorder: boolean;
  readonly pendingReorderReference: LockedReferenceObject<
    PendingState | undefined
  >;
  readonly reorderAnnouncement: string;
  readonly reorderLoading: boolean;
  readonly reorderRollbackReference: LockedReferenceObject<
    RollbackState | undefined
  >;
  readonly reorderSaveInFlightReference: LockedReferenceObject<boolean>;
  readonly reorderSaveTimerReference: LockedReferenceObject<
    TimerHandle | undefined
  >;
  readonly reorderUndo: UndoState | undefined;
  readonly reorderUndoAvailable: boolean;
  readonly setReorderAnnouncement: (message: string) => void;
  readonly setReorderLoading: (isLoading: boolean) => void;
  readonly setReorderUndo: (undo: UndoState | undefined) => void;
}

interface SessionScope {
  readonly options: SessionOptions;
  readonly state: SessionState;
}

interface PersistedNotesOptions {
  readonly notes: readonly DomainTypes.Note[];
  readonly offerUndo: boolean;
  readonly ownerCollectionId: number;
  readonly positionNoteId: number | undefined;
  readonly previousNotes: readonly DomainTypes.Note[];
}

interface CommittedReorderOptions {
  readonly offerUndo: boolean;
  readonly positionNoteId: number | undefined;
  readonly previousNotes: readonly DomainTypes.Note[];
}

interface RollbackOptions {
  readonly ownerCollectionId: number;
  readonly previousNotes: readonly DomainTypes.Note[];
  readonly reorderError: unknown;
}

interface SessionCallbacks {
  readonly announceReorderBlock: (message: string | undefined) => void;
  readonly applyPersistedNotes: (options: PersistedNotesOptions) => void;
  readonly applyReorderLocally: (
    nextNotes: readonly DomainTypes.Note[],
    movedNoteId: number | undefined,
  ) => readonly DomainTypes.Note[];
  readonly rollbackPersistedNotes: (
    ownerCollectionId: number,
    previousNotes: readonly DomainTypes.Note[],
    reorderError: unknown,
  ) => void;
}

type ReorderApplyCallbacks = Pick<
  SessionCallbacks,
  "announceReorderBlock" | "applyPersistedNotes" | "applyReorderLocally"
>;

type ReorderRollbackCallback = Pick<SessionCallbacks, "rollbackPersistedNotes">;

interface SessionResult extends SessionCallbacks {
  readonly canReorder: boolean;
  readonly pendingReorderRef: LockedReferenceObject<PendingState | undefined>;
  readonly reorderAnnouncement: string;
  readonly reorderLoading: boolean;
  readonly reorderRollbackRef: LockedReferenceObject<RollbackState | undefined>;
  readonly reorderSaveInFlightRef: LockedReferenceObject<boolean>;
  readonly reorderSaveTimerRef: LockedReferenceObject<TimerHandle | undefined>;
  readonly reorderUndo: UndoState | undefined;
  readonly reorderUndoAvailable: boolean;
  readonly setReorderLoading: (isLoading: boolean) => void;
}

const { clearTimer } = tableReorderHelpersModule,
  { withDisplayOrder } = noteRunsModule,
  isSameOwnerCollection = function isSameOwnerCollection(
    scope: SessionScope,
    ownerCollectionId: number,
  ): boolean {
    return scope.options.notesCollectionIdRef.current === ownerCollectionId;
  },
  getReorderErrorMessage = function getReorderErrorMessage(
    reorderError: unknown,
  ): string {
    let message = String(reorderError);
    if (Error.isError(reorderError)) {
      ({ message } = reorderError);
    }
    return message;
  },
  applyReorderLocallyNow = function applyReorderLocallyNow(
    scope: SessionScope,
    nextNotes: readonly DomainTypes.Note[],
    movedNoteId: number | undefined,
  ): readonly DomainTypes.Note[] {
    const reorderedNotes = withDisplayOrder(nextNotes);
    Reflect.set(scope.options.notesRef, "current", reorderedNotes);
    scope.options.setActionError("");
    scope.options.setNotes(reorderedNotes);
    if (movedNoteId !== undefined) {
      scope.options.focusRowByNoteId(movedNoteId);
    }
    return reorderedNotes;
  },
  announceReorderNow = function announceReorderNow(
    state: SessionState,
    message: string,
  ): void {
    state.setReorderAnnouncement("");
    clearTimer(state.announcementTimerReference.current);
    Reflect.set(
      state.announcementTimerReference,
      "current",
      setTimeout(() => {
        Reflect.set(state.announcementTimerReference, "current", undefined);
        state.setReorderAnnouncement(message);
      }, 0),
    );
  },
  makeReorderUndo = function makeReorderUndo(
    committedNotes: readonly DomainTypes.Note[],
    context: CommittedReorderOptions,
    position: number,
  ): UndoState {
    return {
      committedIds: committedNotes.map((note) => note.id),
      noteId: context.positionNoteId ?? 0,
      position,
      previousNotes: context.previousNotes,
    };
  },
  chooseReorderUndo = function chooseReorderUndo(
    committedNotes: readonly DomainTypes.Note[],
    context: CommittedReorderOptions,
    position: number,
  ): UndoState | undefined {
    if (
      !context.offerUndo ||
      position <= 0 ||
      context.positionNoteId === undefined
    ) {
      return undefined;
    }
    return makeReorderUndo(committedNotes, context, position);
  },
  recordCommittedReorderNow = function recordCommittedReorderNow(
    scope: SessionScope,
    committedNotes: readonly DomainTypes.Note[],
    context: CommittedReorderOptions,
  ): void {
    const position =
      committedNotes.findIndex((note) => note.id === context.positionNoteId) +
      1;
    scope.state.setReorderUndo(
      chooseReorderUndo(committedNotes, context, position),
    );
    if (position > 0) {
      announceReorderNow(
        scope.state,
        `Moved to position ${position} of ${committedNotes.length}`,
      );
    }
  },
  applyPersistedNotesNow = function applyPersistedNotesNow(
    scope: SessionScope,
    options: PersistedNotesOptions,
  ): void {
    if (
      !isSameOwnerCollection(scope, options.ownerCollectionId) ||
      scope.state.pendingReorderReference.current
    ) {
      return;
    }
    Reflect.set(scope.options.notesRef, "current", options.notes);
    scope.options.setNotes(options.notes);
    recordCommittedReorderNow(scope, options.notes, {
      offerUndo: options.offerUndo,
      positionNoteId: options.positionNoteId,
      previousNotes: options.previousNotes,
    });
  },
  rollbackPersistedNotesNow = function rollbackPersistedNotesNow(
    scope: SessionScope,
    rollback: RollbackOptions,
  ): void {
    if (!isSameOwnerCollection(scope, rollback.ownerCollectionId)) {
      return;
    }
    Reflect.set(scope.options.notesRef, "current", rollback.previousNotes);
    scope.options.setNotes(rollback.previousNotes);
    scope.options.setActionError(getReorderErrorMessage(rollback.reorderError));
  },
  createReorderApplyCallbacks = function createReorderApplyCallbacks(
    scope: SessionScope,
  ): ReorderApplyCallbacks {
    return {
      announceReorderBlock: (message): void => {
        if (message !== undefined && message !== "") {
          announceReorderNow(scope.state, message);
        }
      },
      applyPersistedNotes: (options): void => {
        applyPersistedNotesNow(scope, options);
      },
      applyReorderLocally: (
        nextNotes,
        movedNoteId,
      ): readonly DomainTypes.Note[] =>
        applyReorderLocallyNow(scope, nextNotes, movedNoteId),
    };
  },
  createReorderRollbackCallback = function createReorderRollbackCallback(
    scope: SessionScope,
  ): ReorderRollbackCallback {
    return {
      rollbackPersistedNotes: (
        ownerCollectionId,
        previousNotes,
        reorderError,
      ): void => {
        rollbackPersistedNotesNow(scope, {
          ownerCollectionId,
          previousNotes,
          reorderError,
        });
      },
    };
  },
  createReorderCallbacks = function createReorderCallbacks(
    scope: SessionScope,
  ): SessionCallbacks {
    return {
      ...createReorderApplyCallbacks(scope),
      ...createReorderRollbackCallback(scope),
    };
  },
  createReorderResult = function createReorderResult(
    scope: SessionScope,
  ): SessionResult {
    const { state } = scope;
    return {
      ...createReorderCallbacks(scope),
      canReorder: state.canReorder,
      pendingReorderRef: state.pendingReorderReference,
      reorderAnnouncement: state.reorderAnnouncement,
      reorderLoading: state.reorderLoading,
      reorderRollbackRef: state.reorderRollbackReference,
      reorderSaveInFlightRef: state.reorderSaveInFlightReference,
      reorderSaveTimerRef: state.reorderSaveTimerReference,
      reorderUndo: state.reorderUndo,
      reorderUndoAvailable: state.reorderUndoAvailable,
      setReorderLoading: state.setReorderLoading,
    };
  },
  reorderSessionActionsModule = {
    createReorderResult,
  };
export default reorderSessionActionsModule;
