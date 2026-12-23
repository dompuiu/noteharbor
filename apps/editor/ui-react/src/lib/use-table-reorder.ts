import type { Dispatch, RefObject, SetStateAction } from "react";
import noteRunsModule, { type NoteRun } from "./note-runs";
import useTableReorderSession, {
  type ReorderUndo,
} from "./use-table-reorder-session";
import type DomainTypes from "../types/domain";
import createReorderSaver from "./table-reorder-save";
import tableReorderHelpersModule from "./table-reorder-helpers";

interface UseTableReorderOptions {
  readonly collectionId: number | undefined;
  readonly focusRowByNoteId: (noteId: number) => void;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly reorderRail: boolean;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
  readonly setActionError: (message: string) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
}

// The order controller: the local order change, the one save path and its
// Single rollback, the keyboard burst queue, the drag commit and Undo. The
// Screen supplies the list, the cursor and the focus callback; the module owns
// The timers and the refs that outlive a render.
const { moveNotesRun, rowRunAt, selectedRunFor } = noteRunsModule,
  { reorderForManualDrop, resolveKeyboardRun } = tableReorderHelpersModule,
  useTableReorder = function useTableReorder(options: UseTableReorderOptions): {
    announceReorderBlock: (message: string | undefined) => void;
    canReorder: boolean;
    handleKeyboardReorder: (direction: number) => void;
    handleReorder: (
      draggedNoteId: number | undefined,
      targetNoteId: number | undefined,
      placement: "before" | "after",
    ) => Promise<void>;
    handleRowReorder: (noteId: number, direction: number) => void;
    handleSelectionReorder: (direction: number) => void;
    handleUndoReorder: () => void;
    reorderAnnouncement: string;
    reorderLoading: boolean;
    reorderSaveInFlightRef: RefObject<boolean>;
    reorderUndo: ReorderUndo | undefined;
    reorderUndoAvailable: boolean;
  } {
    const session = useTableReorderSession(options),
      { collectionId, focusedRowIdRef, notesRef, selectedIdsRef } = options,
      {
        announceReorderBlock,
        applyReorderLocally,
        canReorder,
        pendingReorderRef,
        reorderAnnouncement,
        reorderLoading,
        reorderRollbackRef,
        reorderSaveInFlightRef,
        reorderUndo,
        reorderUndoAvailable,
      } = session,
      { commitOrder, handleUndoReorder, scheduleReorderSave } =
        createReorderSaver({ collectionId, notesRef, session }),
      isQueueKeyboardReorder = function isQueueKeyboardReorder({
        currentNotes,
        direction,
        focusNoteId,
        ownerCollectionId,
        run,
      }: {
        readonly currentNotes: readonly DomainTypes.Note[];
        readonly direction: number;
        readonly focusNoteId: number | undefined;
        readonly ownerCollectionId: number;
        readonly run: NoteRun;
      }): boolean {
        const nextNotes = moveNotesRun(currentNotes, run, direction);

        if (!nextNotes) {
          // The run is already against the edge: a no-op, not a request.
          return false;
        }

        Reflect.set(
          reorderRollbackRef,
          "current",
          reorderRollbackRef.current ?? {
            collectionId: ownerCollectionId,
            notes: currentNotes,
          },
        );

        {
          const reorderedNotes = applyReorderLocally(nextNotes, focusNoteId);
          Reflect.set(pendingReorderRef, "current", {
            collectionId: ownerCollectionId,
            notes: reorderedNotes,
            positionNoteId: currentNotes[run.start].id,
          });
        }
        return true;
      },
      handleKeyboardReorder = function handleKeyboardReorder(
        direction: number,
      ): void {
        if (collectionId === undefined) {
          return;
        }

        const currentNotes = notesRef.current,
          selectedIds = selectedIdsRef.current,
          target = resolveKeyboardRun({
            announceReorderBlock,
            currentNotes,
            focusedRowIdRef,
            selectedIds,
          });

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
      handleRowReorder = function handleRowReorder(
        noteId: number,
        direction: number,
      ): void {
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
      ): void {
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
      // The rows hand the drag back here once the drop lands; they own the
      // Placeholder and the preview, so all that is left is the reorder itself.
      handleReorder = async function handleReorder(
        draggedNoteId: number | undefined,
        targetNoteId: number | undefined,
        placement: "before" | "after",
      ): Promise<void> {
        if (!canReorder || draggedNoteId === undefined) {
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
      reorderSaveInFlightRef,
      reorderUndo,
      reorderUndoAvailable,
    };
  };

export default useTableReorder;
