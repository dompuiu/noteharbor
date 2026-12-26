import { useEffect, useEffectEvent, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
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
  readonly collectionId: number | undefined;
  readonly notes: readonly DomainTypes.Note[];
  readonly reorderRail: boolean;
}

interface SessionReferences {
  readonly announcementTimerReference: LockedReferenceObject<
    TimerHandle | undefined
  >;
  readonly pendingReorderReference: LockedReferenceObject<
    PendingState | undefined
  >;
  readonly reorderRollbackReference: LockedReferenceObject<
    RollbackState | undefined
  >;
  readonly reorderSaveInFlightReference: LockedReferenceObject<boolean>;
  readonly reorderSaveTimerReference: LockedReferenceObject<
    TimerHandle | undefined
  >;
}

interface SessionStatus {
  readonly reorderAnnouncement: string;
  readonly reorderLoading: boolean;
  readonly setReorderAnnouncement: (message: string) => void;
  readonly setReorderLoading: (isLoading: boolean) => void;
}

interface SessionUndoState {
  readonly reorderUndo: UndoState | undefined;
  readonly setReorderUndo: (undo: UndoState | undefined) => void;
}

interface SessionState
  extends SessionReferences, SessionStatus, SessionUndoState {
  readonly canReorder: boolean;
  readonly reorderUndoAvailable: boolean;
}

interface FlushState {
  readonly announcementTimerReference: LockedReferenceObject<
    TimerHandle | undefined
  >;
  readonly pendingReorderReference: LockedReferenceObject<
    PendingState | undefined
  >;
  readonly reorderSaveTimerReference: LockedReferenceObject<
    TimerHandle | undefined
  >;
}

const { reorderNotes: saveNotesOrder } = apiModule,
  { clearTimer } = tableReorderHelpersModule,
  useSessionReferences = function useSessionReferences(): SessionReferences {
    const announcementTimerReference = useRef<TimerHandle | undefined>(
        undefined,
      ),
      pendingReorderReference = useRef<PendingState | undefined>(undefined),
      reorderRollbackReference = useRef<RollbackState | undefined>(undefined),
      reorderSaveInFlightReference = useRef<boolean>(false),
      reorderSaveTimerReference = useRef<TimerHandle | undefined>(undefined);

    return {
      announcementTimerReference,
      pendingReorderReference,
      reorderRollbackReference,
      reorderSaveInFlightReference,
      reorderSaveTimerReference,
    };
  },
  useSessionStatus = function useSessionStatus(): SessionStatus {
    const [reorderLoading, setReorderLoading] = useState(false),
      [reorderAnnouncement, setReorderAnnouncement] = useState("");

    return {
      reorderAnnouncement,
      reorderLoading,
      setReorderAnnouncement,
      setReorderLoading,
    };
  },
  useReorderUndoState = function useReorderUndoState(
    collectionId: number | undefined,
  ): SessionUndoState {
    const [reorderUndo, setReorderUndo] = useState<UndoState | undefined>(),
      [reorderCollectionId, setReorderCollectionId] = useState(collectionId);

    if (reorderCollectionId !== collectionId) {
      setReorderCollectionId(collectionId);
      setReorderUndo(undefined);
    }
    return { reorderUndo, setReorderUndo };
  },
  isReorderUndoAvailable = function isReorderUndoAvailable(
    notes: readonly DomainTypes.Note[],
    isReorderRail: boolean,
    reorderUndo: UndoState | undefined,
  ): boolean {
    if (reorderUndo === undefined) {
      return false;
    }
    return (
      isReorderRail &&
      notes.length === reorderUndo.committedIds.length &&
      notes.every((note, index) => note.id === reorderUndo.committedIds[index])
    );
  },
  useSessionState = function useSessionState(
    options: SessionOptions,
  ): SessionState {
    const references = useSessionReferences(),
      status = useSessionStatus(),
      undo = useReorderUndoState(options.collectionId);

    return {
      ...references,
      ...status,
      ...undo,
      canReorder: options.reorderRail && !status.reorderLoading,
      reorderUndoAvailable: isReorderUndoAvailable(
        options.notes,
        options.reorderRail,
        undo.reorderUndo,
      ),
    };
  },
  clearCollectionReorderState = function clearCollectionReorderState(
    state: SessionState,
  ): void {
    clearTimer(state.reorderSaveTimerReference.current);
    Reflect.set(state.reorderSaveTimerReference, "current", undefined);
    Reflect.set(state.pendingReorderReference, "current", undefined);
    Reflect.set(state.reorderRollbackReference, "current", undefined);
  },
  useCollectionCleanup = function useCollectionCleanup(
    collectionId: number | undefined,
    state: SessionState,
  ): void {
    const cleanup = useEffectEvent(() => {
      clearCollectionReorderState(state);
    });
    useEffect(() => {
      cleanup();
    }, [collectionId]);
  },
  flushPendingReorder = function flushPendingReorder(state: FlushState): void {
    // Leaving the screen mid-burst still persists the last applied order;
    // There is no state left to roll back into.
    clearTimer(state.reorderSaveTimerReference.current);
    clearTimer(state.announcementTimerReference.current);
    const pending = state.pendingReorderReference.current;
    Reflect.set(state.pendingReorderReference, "current", undefined);
    if (pending) {
      void saveNotesOrder(
        pending.notes.map((note) => note.id),
        pending.collectionId,
      ).catch(() => {
        /* Persistence failure is not reported here. */
      });
    }
  },
  useUnmountSave = function useUnmountSave(state: SessionState): void {
    const flushOnUnmount = useEffectEvent(() => {
      flushPendingReorder(state);
    });

    useEffect(() => {
      const cleanup = (): void => {
        flushOnUnmount();
      };
      return cleanup;
    }, []);
  },
  tableReorderSessionStateModule = {
    useCollectionCleanup,
    useSessionState,
    useUnmountSave,
  };

export default tableReorderSessionStateModule;
