import type { Dispatch, ReactNode, SetStateAction } from "react";
import AddNoteButton from "./add-note-button";
import type DomainTypes from "../types/domain";
import type useTableReorder from "../lib/use-table-reorder";
import type useThumbPreview from "../lib/use-thumb-preview";

const resolveFrontThumb = function resolveFrontThumb(
    thumbPreviewState: Readonly<
      ReturnType<typeof useThumbPreview>
    >["thumbPreviewState"],
    rowModelsByNoteId: {
      readonly get: (
        noteId: number,
      ) => { readonly frontThumb: string | undefined } | undefined;
    },
  ): string | undefined {
    if (!thumbPreviewState) {
      return undefined;
    }
    return rowModelsByNoteId.get(thumbPreviewState.noteId)?.frontThumb;
  },
  resolveMoveRequest = function resolveMoveRequest({
    bumpCollectionNoteCount,
    collectionId,
    collections,
    handleMoveStayed,
    moveRequest,
    notes,
    onNoteCountChange,
    setMoveRequest,
  }: {
    readonly bumpCollectionNoteCount: (
      destinationCollectionId: number,
      delta: number,
    ) => void;
    readonly collectionId: number | undefined;
    readonly collections: readonly DomainTypes.Collection[];
    readonly handleMoveStayed: (
      message?: LockedReactNode,
      movedIds?: readonly number[],
    ) => void;
    readonly moveRequest: { readonly noteIds: readonly number[] } | undefined;
    readonly notes: readonly DomainTypes.Note[];
    readonly onNoteCountChange:
      | ((collectionId: number, count: number) => void)
      | undefined;
    readonly setMoveRequest: Dispatch<
      SetStateAction<{ readonly noteIds: readonly number[] } | undefined>
    >;
  }):
    | {
        readonly collections: readonly DomainTypes.Collection[];
        readonly currentCollectionId: number;
        readonly noteIds: readonly number[];
        readonly onClose: () => void;
        readonly onMoved: (destinationId: number, movedCount: number) => void;
        readonly onStayed: (
          message?: LockedReactNode,
          movedIds?: readonly number[],
        ) => void;
      }
    | undefined {
    if (!moveRequest || collectionId === undefined) {
      return undefined;
    }
    return {
      collections,
      currentCollectionId: collectionId,
      noteIds: moveRequest.noteIds,
      onClose: (): void => {
        setMoveRequest(undefined);
      },
      onMoved: (destinationId: number, movedCount: number): void => {
        // Both sides of the move: this table drops the rows and the
        // Destination gains them, whether the move stays here or
        // Opens the destination's table next.
        onNoteCountChange?.(
          collectionId,
          Math.max(0, notes.length - movedCount),
        );
        bumpCollectionNoteCount(destinationId, movedCount);
      },
      onStayed: handleMoveStayed,
    };
  },
  resolveFooterHint = function resolveFooterHint(
    reorderHint: string | undefined,
  ): ReactNode {
    if (reorderHint !== undefined && reorderHint !== "") {
      return <span className="table-footer-segment">{reorderHint}</span>;
    }
    return undefined;
  },
  resolveFooterStatus = function resolveFooterStatus({
    handleUndoReorder,
    reorderLoading,
    reorderUndo,
    reorderUndoAvailable,
  }: {
    readonly handleUndoReorder: Readonly<
      ReturnType<typeof useTableReorder>
    >["handleUndoReorder"];
    readonly reorderLoading: boolean;
    readonly reorderUndo: Readonly<
      ReturnType<typeof useTableReorder>
    >["reorderUndo"];
    readonly reorderUndoAvailable: boolean;
  }): ReactNode {
    if (reorderLoading) {
      return (
        <span className="table-footer-status">Saving manual order...</span>
      );
    }
    if (reorderUndoAvailable && reorderUndo) {
      return (
        <span className="table-footer-status">
          Moved to position {reorderUndo.position}
          <span aria-hidden="true"> · </span>
          <button
            className="table-footer-undo"
            onClick={handleUndoReorder}
            title="Restore the order from before the last move"
            type="button"
          >
            Undo
          </button>
        </span>
      );
    }
    return undefined;
  },
  resolveRailStart = function resolveRailStart({
    isCollectionEditing,
    isNewCollection,
    noCollections,
    openCreateNote,
    showingNewCollectionForm,
  }: {
    readonly isCollectionEditing: boolean;
    readonly isNewCollection: boolean;
    readonly noCollections: boolean;
    readonly openCreateNote: () => void;
    readonly showingNewCollectionForm: boolean;
  }): ReactNode {
    if (!isCollectionEditing && !showingNewCollectionForm) {
      return (
        <AddNoteButton
          disabled={noCollections || isNewCollection}
          onClick={openCreateNote}
          shortcut="a"
        />
      );
    }
    return undefined;
  },
  notesTableResolversModule = {
    resolveFooterHint,
    resolveFooterStatus,
    resolveFrontThumb,
    resolveMoveRequest,
    resolveRailStart,
  };

export default notesTableResolversModule;
