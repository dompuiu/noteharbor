"use no memo";

import type { JSX } from "react";

interface CommitPairProperties {
  readonly cancelDisabled: boolean;
  readonly onCancel: () => void;
  readonly saveDisabled: boolean;
  readonly saving: boolean;
}

interface CollectionEditFormProperties {
  readonly canSaveCollectionEdit: boolean;
  readonly collectionEditFieldRef?: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionEditName: string;
  readonly loadingCollections: boolean;
  readonly onCancelCollectionEdit?: () => void;
  readonly onCollectionEditNameBlur?: () => void;
  readonly onCollectionEditNameChange?: (name: string) => void;
  readonly onCollectionEditNameKeyDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onSaveCollectionEdit?: () => void | Promise<void>;
  readonly savingCollectionEdit: boolean;
}

interface NewCollectionFormProperties {
  readonly collectionNameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly draftCollectionName: string;
  readonly handleNewCollectionNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleNewCollectionSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly onCancelNewCollection?: () => void;
  readonly onNewCollectionNameChange?: (name: string) => void;
  readonly savingNewCollection: boolean;
}

interface RenameCollectionFormProperties {
  readonly cancelCollectionRename: () => void;
  readonly collectionActionError: string;
  readonly collectionRenameDraft: string;
  readonly collectionRenameErrorId: string;
  readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly handleCollectionRenameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly savingCollectionRename: boolean;
  readonly setCollectionActionError: (message: string) => void;
  readonly setCollectionRenameDraft: (name: string) => void;
  readonly submitCollectionRename: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
}

interface CollectionRenameFormProperties {
  readonly children: LockedReactNode;
  readonly onSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
}

interface RenameAriaProperties {
  readonly describedBy: string | undefined;
  readonly isInvalid: boolean | undefined;
}

const noop = (): void => undefined,
  createFieldReferenceSetter = function createFieldReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLInputElement | null> | undefined,
  ): (element: LockedHTMLInputElement | null) => void {
    return function setCollectionNameField(
      element: LockedHTMLInputElement | null,
    ): void {
      if (reference !== undefined) {
        Reflect.set(reference, "current", element);
      }
    };
  },
  CollectionSaveButton = function CollectionSaveButton(properties: {
    readonly disabled: boolean;
    readonly saving: boolean;
  }): JSX.Element {
    let content = "Save";
    if (properties.saving) {
      content = "Saving…";
    }
    return (
      <button
        className="button button-primary"
        disabled={properties.disabled}
        title="Save (Enter)"
        type="submit"
      >
        {content}
      </button>
    );
  },
  CollectionCancelButton = function CollectionCancelButton({
    disabled,
    onCancel,
  }: {
    readonly disabled: boolean;
    readonly onCancel: () => void;
  }): JSX.Element {
    return (
      <button
        className="button"
        disabled={disabled}
        onClick={onCancel}
        title="Cancel (Esc)"
        type="button"
      >
        Cancel
      </button>
    );
  },
  // The save/cancel pair under every collection name form. One component keeps
  // The three drafts (edit, new, rename) reading alike.
  CollectionCommitPair = function CollectionCommitPair({
    cancelDisabled,
    onCancel,
    saveDisabled,
    saving,
  }: CommitPairProperties): JSX.Element {
    return (
      <>
        <CollectionSaveButton disabled={saveDisabled} saving={saving} />
        <CollectionCancelButton disabled={cancelDisabled} onCancel={onCancel} />
      </>
    );
  },
  CollectionRenameForm = function CollectionRenameForm({
    children,
    onSubmit,
  }: CollectionRenameFormProperties): JSX.Element {
    return (
      <form className="collection-rename-form" onSubmit={onSubmit}>
        {children}
      </form>
    );
  },
  createEditSubmitHandler = function createEditSubmitHandler(
    onSave: (() => void | Promise<void>) | undefined,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return function handleEditSubmit(
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ): void {
      event.preventDefault();
      void onSave?.();
    };
  },
  canSaveCollectionEdit = function canSaveCollectionEdit(
    properties: CollectionEditFormProperties,
  ): boolean {
    return (
      properties.canSaveCollectionEdit &&
      !properties.savingCollectionEdit &&
      !properties.loadingCollections
    );
  },
  CollectionEditInput = function CollectionEditInput(
    properties: CollectionEditFormProperties,
  ): JSX.Element {
    return (
      <input
        aria-label="Collection name"
        className="showcase-name-field"
        disabled={properties.savingCollectionEdit}
        onBlur={properties.onCollectionEditNameBlur ?? undefined}
        onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) =>
          properties.onCollectionEditNameChange?.(event.target.value)
        }
        onKeyDown={properties.onCollectionEditNameKeyDown ?? undefined}
        ref={createFieldReferenceSetter(properties.collectionEditFieldRef)}
        value={properties.collectionEditName}
      />
    );
  },
  // The form shown while the existing collection name is being edited.
  CollectionEditForm = function CollectionEditForm(
    properties: CollectionEditFormProperties,
  ): JSX.Element {
    return (
      <CollectionRenameForm
        onSubmit={createEditSubmitHandler(properties.onSaveCollectionEdit)}
      >
        <CollectionEditInput {...properties} />
        <CollectionCommitPair
          cancelDisabled={properties.savingCollectionEdit}
          onCancel={properties.onCancelCollectionEdit ?? noop}
          saveDisabled={!canSaveCollectionEdit(properties)}
          saving={properties.savingCollectionEdit}
        />
      </CollectionRenameForm>
    );
  },
  NewCollectionInput = function NewCollectionInput(
    properties: NewCollectionFormProperties,
  ): JSX.Element {
    return (
      <input
        aria-label="Collection name"
        className="showcase-name-field"
        disabled={properties.savingNewCollection}
        onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
          properties.onNewCollectionNameChange?.(event.target.value);
        }}
        onKeyDown={properties.handleNewCollectionNameKeyDown}
        ref={createFieldReferenceSetter(properties.collectionNameFieldRef)}
        value={properties.draftCollectionName}
      />
    );
  },
  // The form shown while a new collection is being named.
  NewCollectionForm = function NewCollectionForm(
    properties: NewCollectionFormProperties,
  ): JSX.Element {
    return (
      <CollectionRenameForm onSubmit={properties.handleNewCollectionSubmit}>
        <NewCollectionInput {...properties} />
        <CollectionCommitPair
          cancelDisabled={properties.savingNewCollection}
          onCancel={properties.onCancelNewCollection ?? noop}
          saveDisabled={properties.savingNewCollection}
          saving={properties.savingNewCollection}
        />
      </CollectionRenameForm>
    );
  },
  buildRenameAria = function buildRenameAria(
    properties: RenameCollectionFormProperties,
  ): RenameAriaProperties {
    if (properties.collectionActionError) {
      return {
        describedBy: properties.collectionRenameErrorId,
        isInvalid: true,
      };
    }
    return { describedBy: undefined, isInvalid: undefined };
  },
  createRenameChangeHandler = function createRenameChangeHandler(
    properties: RenameCollectionFormProperties,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleRenameChange(
      event: LockedReactChangeEvent<LockedHTMLInputElement>,
    ): void {
      properties.setCollectionRenameDraft(event.target.value);
      properties.setCollectionActionError("");
    };
  },
  RenameCollectionInput = function RenameCollectionInput(
    properties: RenameCollectionFormProperties,
  ): JSX.Element {
    const aria = buildRenameAria(properties);
    return (
      <input
        aria-describedby={aria.describedBy}
        aria-invalid={aria.isInvalid}
        aria-label="Collection name"
        className="showcase-name-field"
        disabled={properties.savingCollectionRename}
        onChange={createRenameChangeHandler(properties)}
        onKeyDown={properties.handleCollectionRenameKeyDown}
        ref={createFieldReferenceSetter(properties.collectionRenameFieldRef)}
        value={properties.collectionRenameDraft}
      />
    );
  },
  // The name field shown while the collection is being renamed from the menu.
  RenameCollectionForm = function RenameCollectionForm(
    properties: RenameCollectionFormProperties,
  ): JSX.Element {
    return (
      <CollectionRenameForm onSubmit={properties.submitCollectionRename}>
        <RenameCollectionInput {...properties} />
        <CollectionCommitPair
          cancelDisabled={properties.savingCollectionRename}
          onCancel={properties.cancelCollectionRename}
          saveDisabled={properties.savingCollectionRename}
          saving={properties.savingCollectionRename}
        />
      </CollectionRenameForm>
    );
  },
  collectionHeadingFormsModule = {
    CollectionEditForm,
    NewCollectionForm,
    RenameCollectionForm,
  };

export default collectionHeadingFormsModule;
