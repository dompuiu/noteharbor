"use no memo";

import type { ComponentProps, JSX } from "react";
import MoveNotesDialogForm from "./move-notes-dialog-form";
import moveNotesDialogModelModule from "./move-notes-dialog-model";

type MoveNotesDialogProperties = Parameters<
  typeof moveNotesDialogModelModule.useMoveNotesDialogModel
>[0];
type MoveNotesDialogModel = ReturnType<
  typeof moveNotesDialogModelModule.useMoveNotesDialogModel
>;
type MoveNotesFormProperties = ComponentProps<typeof MoveNotesDialogForm>;
type MoveFormDataProperties = Pick<
  MoveNotesFormProperties,
  | "cancelRef"
  | "collections"
  | "currentCollectionId"
  | "emptyPositionMessage"
  | "positionInvalid"
  | "positionMode"
  | "positionNotes"
  | "positionReferenceId"
  | "saving"
  | "selectedCollectionId"
  | "showCollectionAfter"
>;
type MoveFormEventProperties = Pick<
  MoveNotesFormProperties,
  | "error"
  | "onClose"
  | "onCollectionChange"
  | "onMove"
  | "onPositionModeChange"
  | "onPositionReferenceChange"
  | "onShowCollectionAfterChange"
>;

interface MoveNotesDialogPanelProperties {
  readonly children: LockedReactNode;
  readonly model: MoveNotesDialogModel;
}

const { useMoveNotesDialogModel } = moveNotesDialogModelModule,
  createDialogReferenceSetter = function createDialogReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return function setMoveDialogElement(
      element: LockedHTMLDivElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  buildMoveFormDataProperties = function buildMoveFormDataProperties(
    model: MoveNotesDialogModel,
  ): MoveFormDataProperties {
    return {
      cancelRef: model.cancelReference,
      collections: model.collections,
      currentCollectionId: model.currentCollectionId,
      emptyPositionMessage: model.emptyPositionMessage,
      positionInvalid: model.positionInvalid,
      positionMode: model.positionMode,
      positionNotes: model.positionNotes,
      positionReferenceId: model.positionReferenceId,
      saving: model.saving,
      selectedCollectionId: model.destinationCollectionId,
      showCollectionAfter: model.showCollectionAfter,
    };
  },
  buildMoveFormEventProperties = function buildMoveFormEventProperties(
    model: MoveNotesDialogModel,
  ): MoveFormEventProperties {
    return {
      error: model.error,
      onClose: model.onClose,
      onCollectionChange: model.handleCollectionChange,
      onMove: model.handleMove,
      onPositionModeChange: model.handlePositionModeChange,
      onPositionReferenceChange: model.setPositionReferenceId,
      onShowCollectionAfterChange: model.setShowCollectionAfter,
    };
  },
  MoveNotesDialogPanel = function MoveNotesDialogPanel({
    children,
    model,
  }: MoveNotesDialogPanelProperties): JSX.Element {
    return (
      <div
        aria-labelledby={model.titleId}
        aria-modal="true"
        className="confirm-dialog move-dialog"
        ref={createDialogReferenceSetter(model.dialogReference)}
        role="dialog"
      >
        <h2 className="confirm-dialog-title" id={model.titleId}>
          {model.title}
        </h2>
        {children}
      </div>
    );
  },
  MoveNotesDialogContent = function MoveNotesDialogContent({
    model,
  }: {
    readonly model: MoveNotesDialogModel;
  }): JSX.Element {
    const formProperties = {
      ...buildMoveFormDataProperties(model),
      ...buildMoveFormEventProperties(model),
    };
    return (
      <div className="confirm-dialog-overlay" role="presentation">
        <MoveNotesDialogPanel model={model}>
          <MoveNotesDialogForm {...formProperties} />
        </MoveNotesDialogPanel>
      </div>
    );
  },
  MoveNotesDialog = function MoveNotesDialog(
    properties: MoveNotesDialogProperties,
  ): JSX.Element {
    const model = useMoveNotesDialogModel(properties);
    return <MoveNotesDialogContent model={model} />;
  };

export default MoveNotesDialog;
