import { createMemo, createSignal } from "solid-js";
import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import type allNotesScreenQueryModule from "./all-notes-screen-query";

type QueryBase = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryBase
>;
type ScreenServices = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesScreenServices
>;
type Toast = ScreenServices["toast"];
type MoveTarget = AllNotesScreenTypes["AllNotesMoveTarget"];

interface MoveState {
  readonly closeMoveNote: () => void;
  readonly movingNote: () => MoveTarget | undefined;
  readonly movingNoteIds: () => readonly number[];
  readonly openMoveNote: (target: MoveTarget) => void;
}

interface MoveHandlers {
  readonly handleMoveMoved: (
    destinationCollectionId: number,
    movedCount: number,
  ) => void;
  readonly handleMoveStayed: (
    message: string | undefined,
    movedIds: readonly number[],
  ) => void;
}

const { updateMovedCollectionCounts } = allNotesScreenHelpers,
  useAllNotesMoveState = function useAllNotesMoveState(): MoveState {
    const [movingNote, setMovingNote] = createSignal<MoveTarget | undefined>(),
      movingNoteIdsMemo = function movingNoteIdsMemo(): readonly number[] {
        const moving = movingNote();
        if (!moving) {
          return [];
        }
        return [moving.noteId];
      },
      movingNoteIds = createMemo(movingNoteIdsMemo),
      closeMoveNote = (): void => {
        setMovingNote(undefined);
      },
      openMoveNote = function openMoveNote(target: MoveTarget): void {
        setMovingNote(target);
      };
    return { closeMoveNote, movingNote, movingNoteIds, openMoveNote };
  },
  applyMovedCounts = function applyMovedCounts(
    options: Readonly<{
      readonly base: QueryBase;
      readonly count: number;
      readonly destination: number;
      readonly moveState: MoveState;
    }>,
  ): void {
    const moving = options.moveState.movingNote();
    if (moving) {
      updateMovedCollectionCounts({
        destinationCollectionId: options.destination,
        movedCount: options.count,
        moving,
        scope: options.base.collections,
      });
    }
  },
  useAllNotesMoveMovedHandler = function useAllNotesMoveMovedHandler(
    base: QueryBase,
    moveState: MoveState,
  ): Pick<MoveHandlers, "handleMoveMoved"> {
    return {
      handleMoveMoved: function handleMoveMoved(
        destinationCollectionId,
        movedCount,
      ): void {
        applyMovedCounts({
          base,
          count: movedCount,
          destination: destinationCollectionId,
          moveState,
        });
        base.notesData.reload();
      },
    };
  },
  useAllNotesMoveStayedHandler = function useAllNotesMoveStayedHandler(
    base: QueryBase,
    toast: Toast,
  ): Pick<MoveHandlers, "handleMoveStayed"> {
    return {
      handleMoveStayed: function handleMoveStayed(message, movedIds): void {
        if (movedIds.length > 0) {
          base.notesData.reload();
        }
        if (message !== undefined && message.length > 0) {
          toast?.show(message);
        }
      },
    };
  },
  useAllNotesMoveHandlers = function useAllNotesMoveHandlers(
    base: QueryBase,
    toast: Toast,
    moveState: MoveState,
  ): MoveHandlers {
    const movedHandler = useAllNotesMoveMovedHandler(base, moveState),
      stayedHandler = useAllNotesMoveStayedHandler(base, toast);
    return { ...movedHandler, ...stayedHandler };
  },
  allNotesScreenMoveModule = {
    useAllNotesMoveHandlers,
    useAllNotesMoveState,
  };

export default allNotesScreenMoveModule;
