import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import noteRunsModule from "./note-runs";
import tableReorderHelpersModule from "./table-reorder-helpers";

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

const { reorderNotes: saveNotesOrder } = apiModule,
  { clearTimer } = tableReorderHelpersModule,
  { withDisplayOrder } = noteRunsModule,
  useTableReorderSession = function useTableReorderSession({
    collectionId,
    focusRowByNoteId,
    notes,
    notesCollectionIdRef,
    notesRef,
    reorderRail,
    setActionError,
    setNotes,
  }: ReorderSessionOptions): ReorderSession {
    const [reorderLoading, setReorderLoading] = useState(false),
      // The one step of undo the footer offers after a committed reorder. It
      // Holds the previous order and invalidates it when the list changes.
      [reorderUndo, setReorderUndo] = useState<ReorderUndo | undefined>(),
      // Reorder feedback — a landed position or a blocked move — explains itself
      // Through this polite live region instead of failing silently.
      [reorderAnnouncement, setReorderAnnouncement] = useState(""),
      reorderAnnouncementTimerReference = useRef<TimerHandle | undefined>(
        undefined,
      ),
      // Keyboard moves apply locally at once and save once the burst settles.
      // The pending ref queues a move that lands while a save is in flight.
      reorderSaveTimerReference = useRef<TimerHandle | undefined>(undefined),
      reorderSaveInFlightReference = useRef<boolean>(false),
      pendingReorderReference = useRef<PendingReorder | undefined>(undefined),
      // The order before a keyboard burst began: the one rollback restores when
      // Any save in the burst fails.
      reorderRollbackReference = useRef<ReorderRollback | undefined>(undefined),
      // A save in flight only stops the grips from taking a drop; it must not
      // Unmount them and blank the whole reorder rail for the round trip.
      canReorder = reorderRail && !reorderLoading,
      // Undo belongs to the manual-order view and the committed list. A filter,
      // Sort, delete, move, create or refetch invalidates it instead of saving.
      reorderUndoAvailable =
        reorderUndo !== undefined &&
        reorderRail &&
        notes.length === reorderUndo.committedIds.length &&
        notes.every(
          (note, index) => note.id === reorderUndo.committedIds[index],
        ),
      // A collection switch abandons a burst: the queued order names the previous
      // Collection's rows, so it must not land under the new collection.
      [reorderCollectionId, setReorderCollectionId] = useState(collectionId);
    if (reorderCollectionId !== collectionId) {
      setReorderCollectionId(collectionId);
      setReorderUndo(undefined);
    }

    useEffect(() => {
      clearTimer(reorderSaveTimerReference.current);
      reorderSaveTimerReference.current = undefined;
      pendingReorderReference.current = undefined;
      reorderRollbackReference.current = undefined;
    }, [collectionId]);

    useEffect(() => {
      const returnValue = (): void => {
        // Leaving the screen mid-burst still persists the last applied order;
        // There is no state left to roll back into.
        clearTimer(reorderSaveTimerReference.current);
        clearTimer(reorderAnnouncementTimerReference.current);
        const pending = pendingReorderReference.current;
        pendingReorderReference.current = undefined;

        if (pending) {
          void saveNotesOrder(
            pending.notes.map((note) => note.id),
            pending.collectionId,
          ).catch(() => {});
        }
      };
      return returnValue;
    }, []);

    {
      // Apply an order locally at once, so the rows, the cursor and the next key
      // Press all see it before the save round trip.
      const applyReorderLocally = function applyReorderLocally(
          nextNotes: readonly DomainTypes.Note[],
          movedNoteId: number | undefined,
        ): readonly DomainTypes.Note[] {
          const reorderedNotes = withDisplayOrder(nextNotes);

          Reflect.set(notesRef, "current", reorderedNotes);
          setActionError("");
          setNotes(reorderedNotes);

          if (movedNoteId !== undefined) {
            // Focus follows the moved row: its key is stable, so React moves the
            // Same DOM node and focus travels with it.
            focusRowByNoteId(movedNoteId);
          }

          return reorderedNotes;
        },
        announceReorder = function announceReorder(message: string): void {
          // Clearing first makes a repeated sentence re-announce itself.
          setReorderAnnouncement("");
          clearTimer(reorderAnnouncementTimerReference.current);
          reorderAnnouncementTimerReference.current = setTimeout(() => {
            reorderAnnouncementTimerReference.current = undefined;
            setReorderAnnouncement(message);
          }, 0);
        },
        announceReorderBlock = function announceReorderBlock(
          message: string | undefined,
        ): void {
          if (message !== undefined && message !== "") {
            announceReorder(message);
          }
        },
        // A committed save is the one place the landed position, the announcement
        // And the undo target are read from: the server's echo, not the optimistic
        // Order, so a keyboard burst, a drag and the menu all say the same thing.
        recordCommittedReorder = function recordCommittedReorder(
          committedNotes: readonly DomainTypes.Note[],
          previousNotes: readonly DomainTypes.Note[],
          {
            offerUndo,
            positionNoteId,
          }: {
            readonly offerUndo: boolean;
            readonly positionNoteId: number | undefined;
          },
        ): void {
          const position =
            committedNotes.findIndex((note) => note.id === positionNoteId) + 1;

          let value: ReorderUndo | undefined = {
            committedIds: committedNotes.map((note) => note.id),
            noteId: positionNoteId ?? 0,
            position,
            previousNotes,
          };
          if (!offerUndo || position <= 0 || positionNoteId === undefined) {
            value = undefined;
          }
          setReorderUndo(value);

          if (position > 0) {
            announceReorder(
              `Moved to position ${position} of ${committedNotes.length}`,
            );
          }
        },
        applyPersistedNotes = function applyPersistedNotes({
          notes: persistedNotes,
          offerUndo,
          ownerCollectionId,
          positionNoteId,
          previousNotes,
        }: {
          readonly notes: readonly DomainTypes.Note[];
          readonly offerUndo: boolean;
          readonly ownerCollectionId: number;
          readonly positionNoteId: number | undefined;
          readonly previousNotes: readonly DomainTypes.Note[];
        }): void {
          // A newer keyboard move queued while this save was in flight owns the
          // List now; its save will adopt the server's echo instead.
          if (
            notesCollectionIdRef.current !== ownerCollectionId ||
            pendingReorderReference.current
          ) {
            return;
          }

          Reflect.set(notesRef, "current", persistedNotes);
          setNotes(persistedNotes);
          recordCommittedReorder(persistedNotes, previousNotes, {
            offerUndo,
            positionNoteId,
          });
        },
        rollbackPersistedNotes = function rollbackPersistedNotes(
          ownerCollectionId: number,
          previousNotes: readonly DomainTypes.Note[],
          reorderError: unknown,
        ): void {
          if (notesCollectionIdRef.current !== ownerCollectionId) {
            return;
          }

          Reflect.set(notesRef, "current", previousNotes);
          setNotes(previousNotes);
          let message = String(reorderError);
          if (Error.isError(reorderError)) {
            ({ message } = reorderError);
          }
          setActionError(message);
        };

      return {
        announceReorderBlock,
        applyPersistedNotes,
        applyReorderLocally,
        canReorder,
        pendingReorderRef: pendingReorderReference,
        reorderAnnouncement,
        reorderLoading,
        reorderRollbackRef: reorderRollbackReference,
        reorderSaveInFlightRef: reorderSaveInFlightReference,
        reorderSaveTimerRef: reorderSaveTimerReference,
        reorderUndo,
        reorderUndoAvailable,
        rollbackPersistedNotes,
        setReorderLoading,
      };
    }
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { PendingReorder, ReorderSession, ReorderUndo };

export default useTableReorderSession;
