"use no memo";

import { useEffect, useId, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import type { PositionMode } from "../lib/note-form";
import collectionPositionFieldsModule from "./collection-position-fields";
import moveNotesDialogActionsModule from "./move-notes-dialog-actions";
import moveNotesTargetModule from "./move-notes-target";
import useFocusTrap from "../lib/use-focus-trap";
import useWindowShortcuts from "../lib/use-window-shortcuts";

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

interface MoveNotesDialogReferences {
  readonly cancelReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly dialogReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly titleId: string;
}

interface MoveNotesDestinationState {
  readonly destinationCollectionId: number | undefined;
  readonly isSameCollection: boolean;
  readonly setDestinationCollectionId: (id: number) => void;
  readonly targetCollection: DomainTypes.Collection | undefined;
}

interface MoveNotesPositionState {
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly setPositionMode: (mode: PositionMode) => void;
  readonly setPositionReferenceId: (id: number | undefined) => void;
  readonly setShowCollectionAfter: (isShown: boolean) => void;
  readonly showCollectionAfter: boolean;
}

interface MoveNotesStatusState {
  readonly error: string;
  readonly saving: boolean;
  readonly setError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
}

type MoveNotesDialogState = MoveNotesDestinationState &
  MoveNotesPositionState &
  MoveNotesStatusState;

type MoveNotesActionHandlers = ReturnType<
  typeof moveNotesDialogActionsModule.useMoveNotesDialogActions
>;

interface MoveNotesDialogModel
  extends
    MoveNotesActionHandlers,
    MoveNotesDialogProperties,
    MoveNotesDialogReferences,
    MoveNotesDialogState {
  readonly emptyPositionMessage: string;
  readonly positionInvalid: boolean;
  readonly positionNotes: readonly DomainTypes.Note[];
  readonly title: string;
}

interface MoveNotesTargetLoadingOptions {
  readonly destinationCollectionId: number | undefined;
  readonly noteIds: readonly number[];
  readonly requestKey: string;
  readonly sameCollection: boolean;
  readonly setError: (message: string) => void;
  readonly setPositionReferenceId: (id: number | undefined) => void;
}

const { needsPositionReference } = collectionPositionFieldsModule,
  { useMoveNotesDialogActions } = moveNotesDialogActionsModule,
  { firstOtherCollection, resolveEmptyPositionMessage, useMoveNotesTarget } =
    moveNotesTargetModule,
  resolveMoveNotesTitle = function resolveMoveNotesTitle(
    noteCount: number,
  ): string {
    if (noteCount === 1) {
      return "Move note";
    }
    return `Move ${noteCount} notes`;
  },
  buildMoveRequestKey = function buildMoveRequestKey(
    destinationCollectionId: number | undefined,
    isSameCollection: boolean,
    noteIds: readonly number[],
  ): string {
    let scope = "other";
    if (isSameCollection) {
      scope = "same";
    }
    return `${destinationCollectionId ?? "none"}:${scope}:${noteIds.join(",")}`;
  },
  isMovePositionInvalid = function isMovePositionInvalid(
    positionMode: PositionMode,
    positionReferenceId: number | undefined,
  ): boolean {
    return (
      needsPositionReference(positionMode) && positionReferenceId === undefined
    );
  },
  resolveInitialDestination = function resolveInitialDestination(
    properties: MoveNotesDialogProperties,
  ): number | undefined {
    return (
      firstOtherCollection(
        properties.collections,
        properties.currentCollectionId,
      )?.id ?? undefined
    );
  },
  useReferences = function useReferences(
    onClose: () => void,
    isSaving: boolean,
  ): MoveNotesDialogReferences {
    const cancelReference = useRef<LockedHTMLButtonElement | null>(null),
      dialogReference = useRef<LockedHTMLDivElement | null>(null),
      titleId = useId(),
      focusTrap = useFocusTrap(dialogReference, {
        dismissible: !isSaving,
        onDismiss: onClose,
      });
    useEffect(() => {
      cancelReference.current?.focus();
    }, []);
    useWindowShortcuts([focusTrap]);
    return { cancelReference, dialogReference, titleId };
  },
  useMoveNotesDestinationState = function useMoveNotesDestinationState(
    properties: MoveNotesDialogProperties,
  ): MoveNotesDestinationState {
    const [destinationCollectionId, setDestinationCollectionId] = useState<
        number | undefined
      >(resolveInitialDestination(properties)),
      targetCollection =
        properties.collections.find(
          (collection) => collection.id === destinationCollectionId,
        ) ?? undefined;
    return {
      destinationCollectionId,
      isSameCollection:
        destinationCollectionId === properties.currentCollectionId,
      setDestinationCollectionId,
      targetCollection,
    };
  },
  useMoveNotesPositionState =
    function useMoveNotesPositionState(): MoveNotesPositionState {
      const [positionMode, setPositionMode] = useState<PositionMode>("end"),
        [positionReferenceId, setPositionReferenceId] = useState<
          number | undefined
        >(),
        [showCollectionAfter, setShowCollectionAfter] = useState(true);
      return {
        positionMode,
        positionReferenceId,
        setPositionMode,
        setPositionReferenceId,
        setShowCollectionAfter,
        showCollectionAfter,
      };
    },
  useMoveNotesStatusState =
    function useMoveNotesStatusState(): MoveNotesStatusState {
      const [saving, setSaving] = useState(false),
        [error, setError] = useState("");
      return { error, saving, setError, setSaving };
    },
  buildMoveTargetLoadingOptions = function buildMoveTargetLoadingOptions(
    properties: MoveNotesDialogProperties,
    state: MoveNotesDialogState,
  ): MoveNotesTargetLoadingOptions {
    return {
      destinationCollectionId: state.destinationCollectionId,
      noteIds: properties.noteIds,
      requestKey: buildMoveRequestKey(
        state.destinationCollectionId,
        state.isSameCollection,
        properties.noteIds,
      ),
      sameCollection: state.isSameCollection,
      setError: state.setError,
      setPositionReferenceId: state.setPositionReferenceId,
    };
  },
  useMoveNotesTargetLoading = function useMoveNotesTargetLoading(
    properties: MoveNotesDialogProperties,
    state: MoveNotesDialogState,
  ): readonly DomainTypes.Note[] {
    const { targetNotes } = useMoveNotesTarget(
      buildMoveTargetLoadingOptions(properties, state),
    );
    return targetNotes;
  },
  buildMoveNotesDialogDisplay = function buildMoveNotesDialogDisplay(
    properties: MoveNotesDialogProperties,
    state: MoveNotesDialogState,
    targetNotes: readonly DomainTypes.Note[],
  ): Pick<
    MoveNotesDialogModel,
    "emptyPositionMessage" | "positionInvalid" | "positionNotes" | "title"
  > {
    return {
      emptyPositionMessage: resolveEmptyPositionMessage(
        properties.noteIds.length,
      ),
      positionInvalid: isMovePositionInvalid(
        state.positionMode,
        state.positionReferenceId,
      ),
      positionNotes: targetNotes,
      title: resolveMoveNotesTitle(properties.noteIds.length),
    };
  },
  useMoveNotesDialogModel = function useMoveNotesDialogModel(
    properties: MoveNotesDialogProperties,
  ): MoveNotesDialogModel {
    const destination = useMoveNotesDestinationState(properties),
      position = useMoveNotesPositionState(),
      status = useMoveNotesStatusState(),
      state = { ...destination, ...position, ...status },
      targetNotes = useMoveNotesTargetLoading(properties, state),
      references = useReferences(properties.onClose, state.saving),
      actions = useMoveNotesDialogActions(properties, state);
    return {
      ...properties,
      ...state,
      ...actions,
      ...references,
      ...buildMoveNotesDialogDisplay(properties, state, targetNotes),
    };
  },
  moveNotesDialogModelModule = {
    useMoveNotesDialogModel,
  };

export default moveNotesDialogModelModule;
