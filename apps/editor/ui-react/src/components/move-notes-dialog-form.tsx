import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type { PositionMode } from "../lib/note-form";
import collectionPositionFieldsModule from "./collection-position-fields";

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

const { CollectionPositionFields } = collectionPositionFieldsModule,
  resolveSubmitLabel = function resolveSubmitLabel(isSaving: boolean): string {
    if (isSaving) {
      return "Moving...";
    }
    return "Move";
  },
  MoveNotesDialogActions = function MoveNotesDialogActions({
    cancelRef,
    onClose,
    positionInvalid,
    saving,
  }: {
    readonly cancelRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly onClose: () => void;
    readonly positionInvalid: boolean;
    readonly saving: boolean;
  }): JSX.Element {
    return (
      <div className="confirm-dialog-actions">
        <button
          className="button"
          disabled={saving}
          onClick={onClose}
          ref={(element: LockedHTMLButtonElement | null): void => {
            Reflect.set(cancelRef, "current", element);
          }}
          type="button"
        >
          Cancel
        </button>
        <button
          className="button button-primary"
          disabled={saving || positionInvalid}
          type="submit"
        >
          {resolveSubmitLabel(saving)}
        </button>
      </div>
    );
  },
  MoveNotesDialogForm = function MoveNotesDialogForm({
    cancelRef,
    collections,
    currentCollectionId,
    emptyPositionMessage,
    error,
    onCollectionChange,
    onClose,
    onMove,
    onPositionModeChange,
    onPositionReferenceChange,
    onShowCollectionAfterChange,
    positionInvalid,
    positionMode,
    positionNotes,
    positionReferenceId,
    saving,
    selectedCollectionId,
    showCollectionAfter,
  }: MoveNotesDialogFormProperties): JSX.Element {
    return (
      <form
        className="move-dialog-form"
        onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
          event.preventDefault();
          void onMove();
        }}
      >
        <CollectionPositionFields
          collections={collections}
          currentCollectionId={currentCollectionId}
          emptyPositionMessage={emptyPositionMessage}
          onCollectionChange={onCollectionChange}
          onPositionModeChange={onPositionModeChange}
          onPositionReferenceChange={onPositionReferenceChange}
          onShowCollectionAfterChange={onShowCollectionAfterChange}
          positionMode={positionMode}
          positionNotes={positionNotes}
          positionReferenceId={positionReferenceId}
          selectedCollectionId={selectedCollectionId}
          showAfterAction="moving"
          showCollectionAfter={showCollectionAfter}
        />
        {Boolean(error) && <p className="error-text">{error}</p>}
        <MoveNotesDialogActions
          cancelRef={cancelRef}
          onClose={onClose}
          positionInvalid={positionInvalid}
          saving={saving}
        />
      </form>
    );
  };

export default MoveNotesDialogForm;
