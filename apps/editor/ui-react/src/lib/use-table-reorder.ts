import type { Dispatch, RefObject, SetStateAction } from "react";
import useTableReorderSession, {
  type ReorderUndo,
} from "./use-table-reorder-session";
import type DomainTypes from "../types/domain";
import createReorderSaver from "./table-reorder-save";
import reorderActionsModule from "./use-table-reorder-actions";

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

interface UseTableReorderResult {
  readonly announceReorderBlock: (message: string | undefined) => void;
  readonly canReorder: boolean;
  readonly handleKeyboardReorder: (direction: number) => void;
  readonly handleReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number | undefined,
    placement: "after" | "before",
  ) => Promise<void>;
  readonly handleRowReorder: (noteId: number, direction: number) => void;
  readonly handleSelectionReorder: (direction: number) => void;
  readonly handleUndoReorder: () => void;
  readonly reorderAnnouncement: string;
  readonly reorderLoading: boolean;
  readonly reorderSaveInFlightRef: RefObject<boolean>;
  readonly reorderUndo: ReorderUndo | undefined;
  readonly reorderUndoAvailable: boolean;
}

interface ReorderScope {
  readonly options: UseTableReorderOptions;
  readonly saver: ReturnType<typeof createReorderSaver>;
  readonly session: ReturnType<typeof useTableReorderSession>;
}

type ReorderStateResult = Pick<
  UseTableReorderResult,
  | "canReorder"
  | "reorderAnnouncement"
  | "reorderLoading"
  | "reorderSaveInFlightRef"
  | "reorderUndo"
  | "reorderUndoAvailable"
>;

type ReorderKeyboardResult = Pick<
  UseTableReorderResult,
  | "announceReorderBlock"
  | "handleKeyboardReorder"
  | "handleRowReorder"
  | "handleUndoReorder"
>;

type ReorderPointerResult = Pick<
  UseTableReorderResult,
  "handleReorder" | "handleSelectionReorder"
>;

// The order controller: the local order change, the one save path and its
// Single rollback, the keyboard burst queue, the drag commit and Undo.
const {
    handleKeyboardReorderNow,
    handleManualReorder,
    handleRowReorderNow,
    handleSelectionReorderNow,
  } = reorderActionsModule,
  createReorderScope = function createReorderScope(
    options: UseTableReorderOptions,
    session: ReturnType<typeof useTableReorderSession>,
    saver: ReturnType<typeof createReorderSaver>,
  ): ReorderScope {
    return { options, saver, session };
  },
  createTableReorderStateResult = function createTableReorderStateResult(
    scope: ReorderScope,
  ): ReorderStateResult {
    const { session } = scope;

    return {
      canReorder: session.canReorder,
      reorderAnnouncement: session.reorderAnnouncement,
      reorderLoading: session.reorderLoading,
      reorderSaveInFlightRef: session.reorderSaveInFlightRef,
      reorderUndo: session.reorderUndo,
      reorderUndoAvailable: session.reorderUndoAvailable,
    };
  },
  createTableReorderKeyboardCallbacks =
    function createTableReorderKeyboardCallbacks(
      scope: ReorderScope,
    ): ReorderKeyboardResult {
      return {
        announceReorderBlock: scope.session.announceReorderBlock,
        handleKeyboardReorder: (direction): void => {
          handleKeyboardReorderNow(scope, direction);
        },
        handleRowReorder: (noteId, direction): void => {
          handleRowReorderNow(scope, noteId, direction);
        },
        handleUndoReorder: scope.saver.handleUndoReorder,
      };
    },
  createTableReorderPointerCallbacks =
    function createTableReorderPointerCallbacks(
      scope: ReorderScope,
    ): ReorderPointerResult {
      return {
        handleReorder: async (
          draggedNoteId,
          targetNoteId,
          placement,
        ): Promise<void> => {
          await handleManualReorder(scope, {
            draggedNoteId,
            placement,
            targetNoteId,
          });
        },
        handleSelectionReorder: (direction): void => {
          handleSelectionReorderNow(scope, direction);
        },
      };
    },
  createTableReorderResult = function createTableReorderResult(
    scope: ReorderScope,
  ): UseTableReorderResult {
    return {
      ...createTableReorderKeyboardCallbacks(scope),
      ...createTableReorderPointerCallbacks(scope),
      ...createTableReorderStateResult(scope),
    };
  },
  useTableReorder = function useTableReorder(
    options: UseTableReorderOptions,
  ): UseTableReorderResult {
    const session = useTableReorderSession(options),
      saver = createReorderSaver({
        collectionId: options.collectionId,
        notesRef: options.notesRef,
        session,
      }),
      scope = createReorderScope(options, session, saver);

    return createTableReorderResult(scope);
  };

export default useTableReorder;
