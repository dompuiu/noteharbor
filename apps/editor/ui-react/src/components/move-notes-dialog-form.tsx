"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import type { PositionMode } from "../lib/note-form";
import collectionPositionFieldsModule from "./collection-position-fields";

type PositionFieldsComponentProperties = ComponentProps<
  typeof CollectionPositionFields
>;

type MovePositionDisplayProperties = Pick<
  PositionFieldsComponentProperties,
  | "collections"
  | "currentCollectionId"
  | "emptyPositionMessage"
  | "positionMode"
  | "positionNotes"
  | "positionReferenceId"
  | "selectedCollectionId"
  | "showAfterAction"
  | "showCollectionAfter"
>;
type MovePositionHandlerProperties = Pick<
  PositionFieldsComponentProperties,
  | "onCollectionChange"
  | "onPositionModeChange"
  | "onPositionReferenceChange"
  | "onShowCollectionAfterChange"
>;

interface MoveNotesDialogFormProperties {
  readonly cancelRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly collections: readonly DomainTypes.Collection[];
  readonly currentCollectionId: number;
  readonly emptyPositionMessage: string;
  readonly error: string;
  readonly onCollectionChange: (collectionId: number) => void;
  readonly onClose: () => void;
  readonly onMove: () => Promise<void>;
  readonly onPositionModeChange: (mode: PositionMode) => void;
  readonly onPositionReferenceChange: (id: number | undefined) => void;
  readonly onShowCollectionAfterChange: (isShow: boolean) => void;
  readonly positionInvalid: boolean;
  readonly positionMode: PositionMode;
  readonly positionNotes: readonly DomainTypes.Note[];
  readonly positionReferenceId: number | undefined;
  readonly saving: boolean;
  readonly selectedCollectionId: number | undefined;
  readonly showCollectionAfter: boolean;
}

interface MoveNotesCancelButtonProperties {
  readonly cancelRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly disabled: boolean;
  readonly onClose: () => void;
}

interface MoveNotesSubmitButtonProperties {
  readonly disabled: boolean;
  readonly saving: boolean;
}

const { CollectionPositionFields } = collectionPositionFieldsModule,
  resolveSubmitLabel = function resolveSubmitLabel(isSaving: boolean): string {
    if (isSaving) {
      return "Moving...";
    }
    return "Move";
  },
  createCancelReferenceSetter = function createCancelReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): (element: LockedHTMLButtonElement | null) => void {
    return function setCancelElement(
      element: LockedHTMLButtonElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  MoveNotesCancelButton = function MoveNotesCancelButton(
    properties: MoveNotesCancelButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="button"
        disabled={properties.disabled}
        onClick={properties.onClose}
        ref={createCancelReferenceSetter(properties.cancelRef)}
        type="button"
      >
        Cancel
      </button>
    );
  },
  MoveNotesSubmitButton = function MoveNotesSubmitButton(
    properties: MoveNotesSubmitButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="button button-primary"
        disabled={properties.disabled}
        type="submit"
      >
        {resolveSubmitLabel(properties.saving)}
      </button>
    );
  },
  MoveNotesDialogActions = function MoveNotesDialogActions(
    properties: MoveNotesDialogFormProperties,
  ): JSX.Element {
    return (
      <div className="confirm-dialog-actions">
        <MoveNotesCancelButton
          cancelRef={properties.cancelRef}
          disabled={properties.saving}
          onClose={properties.onClose}
        />
        <MoveNotesSubmitButton
          disabled={properties.saving || properties.positionInvalid}
          saving={properties.saving}
        />
      </div>
    );
  },
  buildMovePositionDisplayProperties =
    function buildMovePositionDisplayProperties(
      properties: MoveNotesDialogFormProperties,
    ): MovePositionDisplayProperties {
      return {
        collections: properties.collections,
        currentCollectionId: properties.currentCollectionId,
        emptyPositionMessage: properties.emptyPositionMessage,
        positionMode: properties.positionMode,
        positionNotes: properties.positionNotes,
        positionReferenceId: properties.positionReferenceId,
        selectedCollectionId: properties.selectedCollectionId,
        showAfterAction: "moving",
        showCollectionAfter: properties.showCollectionAfter,
      };
    },
  buildMovePositionHandlerProperties =
    function buildMovePositionHandlerProperties(
      properties: MoveNotesDialogFormProperties,
    ): MovePositionHandlerProperties {
      return {
        onCollectionChange: properties.onCollectionChange,
        onPositionModeChange: properties.onPositionModeChange,
        onPositionReferenceChange: properties.onPositionReferenceChange,
        onShowCollectionAfterChange: properties.onShowCollectionAfterChange,
      };
    },
  MovePositionFields = function MovePositionFields(
    properties: MoveNotesDialogFormProperties,
  ): JSX.Element {
    const positionProperties = {
      ...buildMovePositionDisplayProperties(properties),
      ...buildMovePositionHandlerProperties(properties),
    };
    return <CollectionPositionFields {...positionProperties} />;
  },
  createMoveSubmitHandler = function createMoveSubmitHandler(
    onMove: () => Promise<void>,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return function handleMoveSubmit(
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ): void {
      event.preventDefault();
      void onMove();
    };
  },
  MoveNotesDialogForm = function MoveNotesDialogForm(
    properties: MoveNotesDialogFormProperties,
  ): JSX.Element {
    return (
      <form
        className="move-dialog-form"
        onSubmit={createMoveSubmitHandler(properties.onMove)}
      >
        <MovePositionFields {...properties} />
        {Boolean(properties.error) && (
          <p className="error-text">{properties.error}</p>
        )}
        <MoveNotesDialogActions {...properties} />
      </form>
    );
  };

export default MoveNotesDialogForm;
