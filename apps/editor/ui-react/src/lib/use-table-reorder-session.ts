import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import reorderSessionActionsModule from "./use-table-reorder-session-actions";
import tableReorderSessionStateModule from "./use-table-reorder-session-state";

type TimerHandle = ReturnType<typeof setTimeout>;

type SessionReference<Value> = LockedReferenceObject<Value>;

interface ReorderUndo {
  readonly committedIds: readonly number[];
  readonly noteId: number;
  readonly position: number;
  readonly previousNotes: readonly DomainTypes.Note[];
}

interface PendingReorder {
  readonly notes: readonly DomainTypes.Note[];
  readonly collectionId: number;
  readonly positionNoteId: number;
}

interface ReorderRollback {
  readonly notes: readonly DomainTypes.Note[];
  readonly collectionId: number;
}

interface ReorderSessionOptions {
  readonly collectionId: number | undefined;
  readonly focusRowByNoteId: (noteId: number) => void;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly reorderRail: boolean;
  readonly setActionError: (message: string) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
}

interface ReorderSession {
  readonly announceReorderBlock: (message: string | undefined) => void;
  readonly applyPersistedNotes: (options: {
    readonly notes: readonly DomainTypes.Note[];
    readonly offerUndo: boolean;
    readonly ownerCollectionId: number;
    readonly positionNoteId: number | undefined;
    readonly previousNotes: readonly DomainTypes.Note[];
  }) => void;
  readonly applyReorderLocally: (
    nextNotes: readonly DomainTypes.Note[],
    movedNoteId: number | undefined,
  ) => readonly DomainTypes.Note[];
  readonly canReorder: boolean;
  readonly pendingReorderRef: SessionReference<PendingReorder | undefined>;
  readonly reorderAnnouncement: string;
  readonly reorderLoading: boolean;
  readonly reorderRollbackRef: SessionReference<ReorderRollback | undefined>;
  readonly reorderSaveInFlightRef: LockedReferenceObject<boolean>;
  readonly reorderSaveTimerRef: SessionReference<
    Readonly<TimerHandle> | undefined
  >;
  readonly reorderUndo: ReorderUndo | undefined;
  readonly reorderUndoAvailable: boolean;
  readonly rollbackPersistedNotes: (
    ownerCollectionId: number,
    previousNotes: readonly DomainTypes.Note[],
    reorderError: unknown,
  ) => void;
  readonly setReorderLoading: (isLoading: boolean) => void;
}

const { createReorderResult } = reorderSessionActionsModule,
  { useCollectionCleanup, useSessionState, useUnmountSave } =
    tableReorderSessionStateModule,
  useTableReorderSession = function useTableReorderSession(
    options: ReorderSessionOptions,
  ): ReorderSession {
    const state = useSessionState(options),
      scope = { options, state };

    useCollectionCleanup(options.collectionId, state);
    useUnmountSave(state);
    return createReorderResult(scope);
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { PendingReorder, ReorderSession, ReorderUndo };

export default useTableReorderSession;
