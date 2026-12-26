"use no memo";

import type DomainTypes from "../types/domain";
import type { PositionMode } from "../lib/note-form";
import apiModule from "../lib/api";
import moveNotesTargetModule from "./move-notes-target";
import routesModule from "../lib/routes";
import { useNavigate } from "react-router-dom";

interface MoveNotesDialogProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly currentCollectionId: number;
  readonly noteIds: readonly number[];
  readonly onClose: () => void;
  readonly onMoved?: (
    destinationCollectionId: number,
    movedCount: number,
  ) => void;
  readonly onStayed?: (
    message: string | undefined,
    movedIds: readonly number[],
  ) => void;
}

interface MoveNotesActionState {
  readonly destinationCollectionId: number | undefined;
  readonly error: string;
  readonly isSameCollection: boolean;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly saving: boolean;
  readonly setDestinationCollectionId: (id: number) => void;
  readonly setError: (message: string) => void;
  readonly setPositionMode: (mode: PositionMode) => void;
  readonly setPositionReferenceId: (id: number | undefined) => void;
  readonly setSaving: (isSaving: boolean) => void;
  readonly showCollectionAfter: boolean;
  readonly targetCollection: DomainTypes.Collection | undefined;
}

interface MoveNotesActionContext extends MoveNotesActionState {
  readonly currentCollectionId: number;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly noteIds: readonly number[];
  readonly onClose: () => void;
  readonly onMoved?: (
    destinationCollectionId: number,
    movedCount: number,
  ) => void;
  readonly onStayed?: (
    message: string | undefined,
    movedIds: readonly number[],
  ) => void;
}

interface MoveNotesActionHandlers {
  readonly handleCollectionChange: (collectionId: number) => void;
  readonly handleMove: () => Promise<void>;
  readonly handlePositionModeChange: (mode: PositionMode) => void;
}

const { moveNotes } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  { errorMessage, resolveMovedMessage } = moveNotesTargetModule,
  finishMove = function finishMove(
    collectionId: number,
    context: MoveNotesActionContext,
  ): void {
    const collectionName = context.targetCollection?.name ?? "the collection",
      message = resolveMovedMessage(context.noteIds.length, collectionName);
    context.onMoved?.(collectionId, context.noteIds.length);
    context.onClose();
    if (context.showCollectionAfter) {
      void context.navigate(CATALOG_ROUTES.collection(collectionId), {
        state: { highlightNoteIds: context.noteIds, toast: message },
      });
      return;
    }
    context.onStayed?.(message, context.noteIds);
  },
  executeMove = async function executeMove(
    collectionId: number,
    context: MoveNotesActionContext,
  ): Promise<void> {
    try {
      await moveNotes({
        ids: context.noteIds,
        position: {
          mode: context.positionMode,
          referenceId: context.positionReferenceId,
        },
        sourceCollectionId: context.currentCollectionId,
        targetCollectionId: collectionId,
      });
      finishMove(collectionId, context);
    } catch (moveError: unknown) {
      context.setError(errorMessage(moveError));
    }
    context.setSaving(false);
  },
  handleMove = async function handleMove(
    context: MoveNotesActionContext,
  ): Promise<void> {
    if (context.saving) {
      return;
    }
    context.setError("");
    if (
      context.isSameCollection ||
      context.destinationCollectionId === undefined
    ) {
      context.onStayed?.(undefined, []);
      context.onClose();
      return;
    }
    context.setSaving(true);
    await executeMove(context.destinationCollectionId, context);
  },
  createCollectionChangeHandler = function createCollectionChangeHandler(
    context: MoveNotesActionContext,
  ): (collectionId: number) => void {
    return function handleCollectionChange(collectionId: number): void {
      context.setDestinationCollectionId(collectionId);
      context.setPositionMode("end");
    };
  },
  createMoveHandler = function createMoveHandler(
    context: MoveNotesActionContext,
  ): () => Promise<void> {
    return async function handleMoveAction(): Promise<void> {
      await handleMove(context);
    };
  },
  createPositionModeChangeHandler = function createPositionModeChangeHandler(
    context: MoveNotesActionContext,
  ): (mode: PositionMode) => void {
    return function handlePositionModeChange(mode: PositionMode): void {
      context.setPositionMode(mode);
      context.setPositionReferenceId(undefined);
    };
  },
  createMoveNotesActions = function createMoveNotesActions(
    context: MoveNotesActionContext,
  ): MoveNotesActionHandlers {
    return {
      handleCollectionChange: createCollectionChangeHandler(context),
      handleMove: createMoveHandler(context),
      handlePositionModeChange: createPositionModeChangeHandler(context),
    };
  },
  useMoveNotesDialogActions = function useMoveNotesDialogActions(
    properties: MoveNotesDialogProperties,
    state: MoveNotesActionState,
  ): MoveNotesActionHandlers {
    const navigate = useNavigate(),
      context: MoveNotesActionContext = { ...properties, ...state, navigate };
    return createMoveNotesActions(context);
  },
  moveNotesDialogActionsModule = {
    useMoveNotesDialogActions,
  };

export default moveNotesDialogActionsModule;
