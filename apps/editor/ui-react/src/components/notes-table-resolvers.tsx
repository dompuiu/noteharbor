import type { Dispatch, JSX, ReactNode, SetStateAction } from "react";
import AddNoteButton from "./add-note-button";
import type DomainTypes from "../types/domain";
import type useTableReorder from "../lib/use-table-reorder";
import type useThumbPreview from "../lib/use-thumb-preview";

interface MoveRequestOptions {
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
}

interface ResolvedMoveRequest {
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

interface FooterStatusOptions {
  readonly handleUndoReorder: Readonly<
    ReturnType<typeof useTableReorder>
  >["handleUndoReorder"];
  readonly reorderLoading: boolean;
  readonly reorderUndo: Readonly<
    ReturnType<typeof useTableReorder>
  >["reorderUndo"];
  readonly reorderUndoAvailable: boolean;
}

interface MoveUndoStatusProperties {
  readonly handleUndoReorder: FooterStatusOptions["handleUndoReorder"];
  readonly position: number;
}

interface RailStartOptions {
  readonly isCollectionEditing: boolean;
  readonly isNewCollection: boolean;
  readonly noCollections: boolean;
  readonly openCreateNote: () => void;
  readonly showingNewCollectionForm: boolean;
}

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
  createMoveCloseHandler = function createMoveCloseHandler(
    setMoveRequest: MoveRequestOptions["setMoveRequest"],
  ): () => void {
    return function handleMoveClose(): void {
      setMoveRequest(undefined);
    };
  },
  createMoveMovedHandler = function createMoveMovedHandler(
    options: Readonly<MoveRequestOptions>,
    collectionId: number,
  ): (destinationId: number, movedCount: number) => void {
    return function handleMoved(destinationId, movedCount): void {
      options.onNoteCountChange?.(
        collectionId,
        Math.max(0, options.notes.length - movedCount),
      );
      options.bumpCollectionNoteCount(destinationId, movedCount);
    };
  },
  resolveMoveRequest = function resolveMoveRequest(
    options: Readonly<MoveRequestOptions>,
  ): ResolvedMoveRequest | undefined {
    const { collectionId, moveRequest } = options;
    if (moveRequest === undefined || collectionId === undefined) {
      return undefined;
    }
    return {
      collections: options.collections,
      currentCollectionId: collectionId,
      noteIds: moveRequest.noteIds,
      onClose: createMoveCloseHandler(options.setMoveRequest),
      onMoved: createMoveMovedHandler(options, collectionId),
      onStayed: options.handleMoveStayed,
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
  MoveUndoStatus = function MoveUndoStatus(
    properties: MoveUndoStatusProperties,
  ): JSX.Element {
    return (
      <span className="table-footer-status">
        Moved to position {properties.position}
        <span aria-hidden="true"> · </span>
        <button
          className="table-footer-undo"
          onClick={properties.handleUndoReorder}
          title="Restore the order from before the last move"
          type="button"
        >
          Undo
        </button>
      </span>
    );
  },
  resolveFooterStatus = function resolveFooterStatus(
    options: Readonly<FooterStatusOptions>,
  ): ReactNode {
    if (options.reorderLoading) {
      return (
        <span className="table-footer-status">Saving manual order...</span>
      );
    }
    if (options.reorderUndoAvailable && options.reorderUndo !== undefined) {
      return (
        <MoveUndoStatus
          handleUndoReorder={options.handleUndoReorder}
          position={options.reorderUndo.position}
        />
      );
    }
    return undefined;
  },
  resolveRailStart = function resolveRailStart(
    options: Readonly<RailStartOptions>,
  ): ReactNode {
    if (!options.isCollectionEditing && !options.showingNewCollectionForm) {
      return (
        <AddNoteButton
          disabled={options.noCollections || options.isNewCollection}
          onClick={options.openCreateNote}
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
