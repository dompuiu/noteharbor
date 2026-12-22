import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import noteRunsModule, { type NoteRun } from "./note-runs";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

// The order controller: the local order change, the one save path and its
// Single rollback, the keyboard burst queue, the drag commit and Undo. The
// Screen supplies the list, the cursor and the focus callback; the module owns
// The timers and the refs that outlive a render.
const { moveNotesRun, rowRunAt, selectedRunFor, withDisplayOrder } =
    noteRunsModule,
  { reorderNotes: saveNotesOrder } = apiModule,
  REORDER_SAVE_DEBOUNCE_MS = 250,
  clearTimer = function clearTimer(
    timer: ReturnType<typeof setTimeout> | undefined,
  ): void {
    if (timer != undefined) {
      clearTimeout(timer);
    }
  },
  useTableReorder = function useTableReorder({
    collectionId,
    focusRowByNoteId,
    focusedRowIdRef,
    notes,
    notesCollectionIdRef,
    notesRef,
    reorderRail,
    selectedIdsRef,
    setActionError,
    setNotes,
  }: UseTableReorderOptions) {
    const [reorderLoading, setReorderLoading] = useState(false),
      // The one step of undo the footer offers after a committed reorder. It holds
      // The order to restore, not the order on screen, and the committed ids are
      // Kept so a later delete, move or create invalidates it instead of offering
      // An order the server no longer has.
      [reorderUndo, setReorderUndo] = useState<ReorderUndo | undefined>(),
      // Reorder feedback — a landed position or a blocked move — explains itself
      // Through this polite live region instead of failing silently.
      [reorderAnnouncement, setReorderAnnouncement] = useState(""),
      reorderAnnouncementTimerReference = useRef<
        ReturnType<typeof setTimeout> | undefined
      >(undefined),
      // Keyboard moves apply locally at once and save once the burst settles.
      // `pendingReorderRef` holds the order still to post, so a move that lands
      // While a save is in flight queues behind it instead of being dropped.
      reorderSaveTimerReference = useRef<
        ReturnType<typeof setTimeout> | undefined
      >(undefined),
      reorderSaveInFlightReference = useRef<boolean>(false),
      pendingReorderReference = useRef<PendingReorder | undefined>(undefined),
      // The order before a keyboard burst began: the one rollback restores when
      // Any save in the burst fails.
      reorderRollbackReference = useRef<ReorderRollback | undefined>(undefined),
      // A save in flight only stops the grips from taking a drop; it must not
      // Unmount them, or every reorder would blank the whole reorder rail for the
      // Length of the round trip.
      canReorder = reorderRail && !reorderLoading,
      // Undo belongs to the manual-order view and to the list the reorder
      // Committed. A filter, another sort, a delete, move, create or refetch
      // Changes either, so the offer disappears rather than saving an order the
      // Collector cannot see or the server cannot have any more.
      reorderUndoAvailable =
        reorderUndo != undefined &&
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
      const returnValue = () => {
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

    // Apply an order locally at once, so the rows, the cursor and the next key
    // Press all see it before the save round trip.
    {
      const applyReorderLocally = function applyReorderLocally(
          nextNotes: DomainTypes.Note[],
          movedNoteId: number | undefined,
        ) {
          const reorderedNotes = withDisplayOrder(nextNotes);

          notesRef.current = reorderedNotes;
          setActionError("");
          setNotes(reorderedNotes);

          if (movedNoteId != undefined) {
            // Focus follows the moved row: its key is stable, so React moves the
            // Same DOM node and focus travels with it.
            focusRowByNoteId(movedNoteId);
          }

          return reorderedNotes;
        },
        announceReorder = function announceReorder(message: string) {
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
        ) {
          if (message) {
            announceReorder(message);
          }
        },
        // A committed save is the one place the landed position, the announcement
        // And the undo target are read from: the server's echo, not the optimistic
        // Order, so a keyboard burst, a drag and the menu all say the same thing.
        recordCommittedReorder = function recordCommittedReorder(
          committedNotes: DomainTypes.Note[],
          previousNotes: DomainTypes.Note[],
          {
            offerUndo,
            positionNoteId,
          }: { offerUndo: boolean; positionNoteId: number | undefined },
        ) {
          const position =
            committedNotes.findIndex((note) => note.id === positionNoteId) + 1;

          let value;
          if (offerUndo && position > 0 && positionNoteId != undefined) {
            value = {
              committedIds: committedNotes.map((note) => note.id),
              noteId: positionNoteId,
              position,
              previousNotes,
            };
          } else {
            value = undefined;
          }
          setReorderUndo(value);

          if (position > 0) {
            announceReorder(
              `Moved to position ${position} of ${committedNotes.length}`,
            );
          }
        },
        // The one save path shared by a drag, a keyboard move, the menu and Undo,
        // Including the one rollback: a rejection restores the order from before
        // The change. The result carries the acknowledged order so a burst can move
        // Its rollback baseline forward after each successful save.
        persistReorder = async function persistReorder(
          reorderedNotes: DomainTypes.Note[],
          previousNotes: DomainTypes.Note[],
          {
            offerUndo = true,
            ownerCollectionId,
            positionNoteId,
          }: {
            offerUndo?: boolean;
            ownerCollectionId: number;
            positionNoteId?: number;
          },
        ): Promise<{ notes: DomainTypes.Note[]; ok: boolean }> {
          setReorderLoading(true);
          let outcome: { notes: DomainTypes.Note[]; ok: boolean };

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

            outcome = { notes: previousNotes, ok: false };
          }

          setReorderLoading(false);
          return outcome;
        },
        scheduleReorderSave = function scheduleReorderSave() {
          clearTimer(reorderSaveTimerReference.current);
          reorderSaveTimerReference.current = setTimeout(() => {
            reorderSaveTimerReference.current = undefined;
            void flushPendingReorder();
          }, REORDER_SAVE_DEBOUNCE_MS);
        },
        // Reads the ref fresh: an assignment inside this module narrows the ref's
        // Type to `undefined` across awaits, which the queued-save hand-off must escape.
        readPendingReorder = function readPendingReorder():
          | PendingReorder
          | undefined {
          return pendingReorderReference.current;
        },
        flushPendingReorder = async function flushPendingReorder() {
          if (reorderSaveInFlightReference.current) {
            return;
          }

          const pending = pendingReorderReference.current;

          if (!pending) {
            return;
          }

          pendingReorderReference.current = undefined;
          reorderSaveInFlightReference.current = true;
          await finishPendingSave(pending);
        },
        // A drag is one step with its own drop feedback, so it saves at once rather
        // Than waiting for a burst to settle.
        commitOrder = async function commitOrder(
          nextNotes: DomainTypes.Note[],
          movedNoteId: number | undefined,
          {
            positionNoteId = movedNoteId,
            offerUndo = true,
          }: { positionNoteId?: number; offerUndo?: boolean } = {},
        ) {
          if (collectionId == undefined) {
            return;
          }

          const previousNotes =
            reorderRollbackReference.current?.notes ?? notesRef.current;

          clearTimer(reorderSaveTimerReference.current);
          reorderSaveTimerReference.current = undefined;
          pendingReorderReference.current = undefined;
          reorderRollbackReference.current = undefined;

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
        handleUndoReorder = function handleUndoReorder() {
          if (
            reorderLoading ||
            pendingReorderReference.current ||
            !reorderUndoAvailable
          ) {
            return;
          }

          void commitOrder(reorderUndo.previousNotes, reorderUndo.noteId, {
            offerUndo: false,
          });
        },
        handleRowReorder = function handleRowReorder(
          noteId: number,
          direction: number,
        ) {
          const currentNotes = notesRef.current,
            index = currentNotes.findIndex((note) => note.id === noteId);

          if (index === -1) {
            return;
          }

          {
            const nextNotes = moveNotesRun(
              currentNotes,
              rowRunAt(currentNotes, index),
              direction,
            );

            if (!nextNotes) {
              return;
            }

            void commitOrder(nextNotes, noteId);
          }
        },
        handleSelectionReorder = function handleSelectionReorder(
          direction: number,
        ) {
          if (!canReorder) {
            // An order save is in flight; the arrows stay mounted so focus survives
            // It, but a press must not start a second save.
            return;
          }

          const currentNotes = notesRef.current,
            run = selectedRunFor(currentNotes, new Set(selectedIdsRef.current)),
            nextNotes = moveNotesRun(currentNotes, run, direction);

          if (!nextNotes || !run) {
            return;
          }

          // The bar's arrow keeps focus, so a repeated press lands on the same
          // Control. The announcement names the top of the run, which both the bar
          // And Alt+Up/Down move.
          void commitOrder(nextNotes, undefined, {
            positionNoteId: currentNotes[run.start].id,
          });
        },
        handleKeyboardReorder = function handleKeyboardReorder(
          direction: number,
        ) {
          if (collectionId == undefined) {
            return;
          }

          const currentNotes = notesRef.current,
            selectedIds = selectedIdsRef.current,
            target = resolveKeyboardRun(currentNotes, selectedIds);

          if (!target) {
            return;
          }

          if (
            isQueueKeyboardReorder({
              currentNotes,
              direction,
              focusNoteId: target.focusNoteId,
              ownerCollectionId: collectionId,
              run: target.run,
            })
          ) {
            scheduleReorderSave();
          }
        },
        // The rows hand the drag back here once the drop lands; they own the
        // Placeholder and the preview, so all that is left is the reorder itself.
        handleReorder = async function handleReorder(
          draggedNoteId: number | undefined,
          targetNoteId: number | undefined,
          placement: "before" | "after",
        ) {
          if (!canReorder || draggedNoteId == undefined) {
            return;
          }

          const nextNotes = reorderForManualDrop({
            currentNotes: notesRef.current,
            draggedNoteId,
            placement,
            targetNoteId,
          });

          if (!nextNotes) {
            return;
          }

          await commitOrder(nextNotes, draggedNoteId);
        },
        applyPersistedNotes = function applyPersistedNotes({
          notes,
          offerUndo,
          ownerCollectionId,
          positionNoteId,
          previousNotes,
        }: {
          notes: DomainTypes.Note[];
          offerUndo: boolean;
          ownerCollectionId: number;
          positionNoteId: number | undefined;
          previousNotes: DomainTypes.Note[];
        }): void {
          // A newer keyboard move queued while this save was in flight owns the
          // List now; its save will adopt the server's echo instead.
          if (
            notesCollectionIdRef.current !== ownerCollectionId ||
            pendingReorderReference.current
          ) {
            return;
          }

          notesRef.current = notes;
          setNotes(notes);
          recordCommittedReorder(notes, previousNotes, {
            offerUndo,
            positionNoteId,
          });
        },
        rollbackPersistedNotes = function rollbackPersistedNotes(
          ownerCollectionId: number,
          previousNotes: DomainTypes.Note[],
          reorderError: unknown,
        ): void {
          if (notesCollectionIdRef.current !== ownerCollectionId) {
            return;
          }

          notesRef.current = previousNotes;
          setNotes(previousNotes);
          setActionError((reorderError as ApiTypes.ApiError).message);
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

          reorderSaveInFlightReference.current = false;
          reconcilePendingAfterSave(result, pending);
        },
        reconcilePendingAfterSave = function reconcilePendingAfterSave(
          result: { notes: DomainTypes.Note[]; ok: boolean },
          pending: PendingReorder,
        ): void {
          let queued = readPendingReorder();

          if (result.ok) {
            updateRollbackAfterSave({ notes: result.notes, pending, queued });
          } else {
            queued = clearQueuedAfterFailure(queued, pending);
          }

          if (queued) {
            scheduleReorderSave();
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
            pendingReorderReference.current = undefined;
            reorderRollbackReference.current = undefined;
            return;
          }
          return queued;
        },
        updateRollbackAfterSave = function updateRollbackAfterSave({
          notes,
          pending,
          queued,
        }: {
          notes: DomainTypes.Note[];
          pending: PendingReorder;
          queued: PendingReorder | undefined;
        }): void {
          if (!queued) {
            reorderRollbackReference.current = undefined;
            return;
          }
          if (queued.collectionId === pending.collectionId) {
            // Move the baseline to what the server just acknowledged, so a later
            // Failure in the same burst cannot discard this save. A queued burst in
            // Another collection keeps its own baseline.
            reorderRollbackReference.current = {
              collectionId: pending.collectionId,
              notes,
            };
          }
        },
        resolveSelectedKeyboardRun = function resolveSelectedKeyboardRun(
          currentNotes: DomainTypes.Note[],
          selectedIds: number[],
        ): { focusNoteId: number | undefined; run: NoteRun } | undefined {
          const run = selectedRunFor(currentNotes, new Set(selectedIds));

          if (!run) {
            announceReorderBlock("Select a continuous range to reorder");
            return;
          }

          return {
            focusNoteId: selectionFocusNoteId(currentNotes, run),
            run,
          };
        },
        selectionFocusNoteId = function selectionFocusNoteId(
          currentNotes: DomainTypes.Note[],
          run: NoteRun,
        ): number | undefined {
          const cursorId = focusedRowIdRef.current,
            cursorIndex = currentNotes.findIndex(
              (note) => note.id === cursorId,
            ),
            isCursorInRun = cursorIndex >= run.start && cursorIndex <= run.end;
          if (isCursorInRun) {
            return cursorId;
          }
          return currentNotes[run.start].id;
        },
        resolveUnselectedKeyboardRun = function resolveUnselectedKeyboardRun(
          currentNotes: DomainTypes.Note[],
        ): { focusNoteId: number | undefined; run: NoteRun } | undefined {
          // No selection: the focused row is the unit.
          const cursorId = focusedRowIdRef.current,
            index = currentNotes.findIndex((note) => note.id === cursorId);

          if (index === -1) {
            return;
          }

          return { focusNoteId: cursorId, run: rowRunAt(currentNotes, index) };
        },
        resolveKeyboardRun = function resolveKeyboardRun(
          currentNotes: DomainTypes.Note[],
          selectedIds: number[],
        ): { focusNoteId: number | undefined; run: NoteRun } | undefined {
          if (selectedIds.length > 0) {
            // A selection is the command's scope, exactly like the bar.
            return resolveSelectedKeyboardRun(currentNotes, selectedIds);
          }
          return resolveUnselectedKeyboardRun(currentNotes);
        },
        isQueueKeyboardReorder = function isQueueKeyboardReorder({
          currentNotes,
          direction,
          focusNoteId,
          ownerCollectionId,
          run,
        }: {
          currentNotes: DomainTypes.Note[];
          direction: number;
          focusNoteId: number | undefined;
          ownerCollectionId: number;
          run: NoteRun;
        }): boolean {
          const nextNotes = moveNotesRun(currentNotes, run, direction);

          if (!nextNotes) {
            // The run is already against the edge: a no-op, not a request.
            return false;
          }

          if (!reorderRollbackReference.current) {
            reorderRollbackReference.current = {
              collectionId: ownerCollectionId,
              notes: currentNotes,
            };
          }

          {
            const reorderedNotes = applyReorderLocally(nextNotes, focusNoteId);
            pendingReorderReference.current = {
              collectionId: ownerCollectionId,
              notes: reorderedNotes,
              positionNoteId: currentNotes[run.start].id,
            };
          }
          return true;
        },
        manualDropInsertIndex = function manualDropInsertIndex(
          startIndex: number,
          targetIndex: number,
          placement: "before" | "after",
        ): number {
          const rawInsertIndex = targetIndex + placementOffset(placement);

          if (startIndex < rawInsertIndex) {
            return rawInsertIndex - 1;
          }
          return rawInsertIndex;
        },
        reorderForManualDrop = function reorderForManualDrop({
          currentNotes,
          draggedNoteId,
          placement,
          targetNoteId,
        }: {
          currentNotes: DomainTypes.Note[];
          draggedNoteId: number;
          placement: "before" | "after";
          targetNoteId: number | undefined;
        }): DomainTypes.Note[] | undefined {
          const startIndex = currentNotes.findIndex(
              (note) => note.id === draggedNoteId,
            ),
            targetIndex = currentNotes.findIndex(
              (note) => note.id === targetNoteId,
            );

          if (startIndex === -1 || targetIndex === -1) {
            return;
          }

          if (
            (placement === "before" && startIndex === targetIndex) ||
            (placement === "after" && startIndex === targetIndex + 1)
          ) {
            return;
          }

          return moveNoteInList(
            currentNotes,
            startIndex,
            manualDropInsertIndex(startIndex, targetIndex, placement),
          );
        };

      return {
        announceReorderBlock,
        canReorder,
        handleKeyboardReorder,
        handleReorder,
        handleRowReorder,
        handleSelectionReorder,
        handleUndoReorder,
        reorderAnnouncement,
        reorderLoading,
        reorderSaveInFlightRef: reorderSaveInFlightReference,
        reorderUndo,
        reorderUndoAvailable,
      };
    }
  },
  placementOffset = function placementOffset(
    placement: "before" | "after",
  ): number {
    if (placement === "after") {
      return 1;
    }
    return 0;
  },
  moveNoteInList = function moveNoteInList(
    currentNotes: DomainTypes.Note[],
    startIndex: number,
    insertIndex: number,
  ): DomainTypes.Note[] | undefined {
    const nextNotes = [...currentNotes],
      movedNote = nextNotes.splice(startIndex, 1).at(0);

    if (!movedNote) {
      return;
    }

    nextNotes.splice(insertIndex, 0, movedNote);
    return nextNotes;
  };

interface ReorderUndo {
  committedIds: number[];
  noteId: number;
  position: number;
  previousNotes: DomainTypes.Note[];
}

interface PendingReorder {
  notes: DomainTypes.Note[];
  collectionId: number;
  positionNoteId: number;
}

interface ReorderRollback {
  notes: DomainTypes.Note[];
  collectionId: number;
}

interface UseTableReorderOptions {
  collectionId: number | undefined;
  focusRowByNoteId: (noteId: number) => void;
  focusedRowIdRef: RefObject<number | undefined>;
  notes: DomainTypes.Note[];
  notesCollectionIdRef: RefObject<number | undefined>;
  notesRef: RefObject<DomainTypes.Note[]>;
  reorderRail: boolean;
  selectedIdsRef: RefObject<number[]>;
  setActionError: (message: string) => void;
  setNotes: Dispatch<SetStateAction<DomainTypes.Note[]>>;
}

export default useTableReorder;
