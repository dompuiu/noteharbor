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

// The save/cancel pair under every collection name form. One component keeps
// The three drafts (edit, new, rename) reading alike.
const CollectionCommitPair = function CollectionCommitPair({
    cancelDisabled,
    onCancel,
    saveDisabled,
    saving,
  }: CommitPairProperties): JSX.Element {
    let content = "Save";
    if (saving) {
      content = "Saving…";
    }
    return (
      <>
        <button
          className="button button-primary"
          disabled={saveDisabled}
          title="Save (Enter)"
          type="submit"
        >
          {content}
        </button>
        <button
          className="button"
          disabled={cancelDisabled}
          onClick={onCancel}
          title="Cancel (Esc)"
          type="button"
        >
          Cancel
        </button>
      </>
    );
  },
  // The form shown while the existing collection name is being edited.
  CollectionEditForm = function CollectionEditForm({
    canSaveCollectionEdit,
    collectionEditFieldRef,
    collectionEditName,
    loadingCollections,
    onCancelCollectionEdit,
    onCollectionEditNameBlur,
    onCollectionEditNameChange,
    onCollectionEditNameKeyDown,
    onSaveCollectionEdit,
    savingCollectionEdit,
  }: CollectionEditFormProperties): JSX.Element {
    return (
      <form
        className="collection-rename-form"
        onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
          event.preventDefault();
          void onSaveCollectionEdit?.();
        }}
      >
        <input
          aria-label="Collection name"
          className="showcase-name-field"
          disabled={savingCollectionEdit}
          onBlur={onCollectionEditNameBlur ?? undefined}
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) =>
            onCollectionEditNameChange?.(event.target.value)
          }
          onKeyDown={onCollectionEditNameKeyDown ?? undefined}
          ref={(element: LockedHTMLInputElement | null): void => {
            if (collectionEditFieldRef !== undefined) {
              Reflect.set(collectionEditFieldRef, "current", element);
            }
          }}
          value={collectionEditName}
        />
        <CollectionCommitPair
          cancelDisabled={savingCollectionEdit}
          onCancel={onCancelCollectionEdit ?? ((): void => {})}
          saveDisabled={
            !canSaveCollectionEdit || savingCollectionEdit || loadingCollections
          }
          saving={savingCollectionEdit}
        />
      </form>
    );
  },
  // The form shown while a new collection is being named.
  NewCollectionForm = function NewCollectionForm({
    collectionNameFieldRef,
    handleNewCollectionNameKeyDown,
    handleNewCollectionSubmit,
    draftCollectionName,
    onCancelNewCollection,
    onNewCollectionNameChange,
    savingNewCollection,
  }: NewCollectionFormProperties): JSX.Element {
    return (
      <form
        className="collection-rename-form"
        onSubmit={handleNewCollectionSubmit}
      >
        <input
          aria-label="Collection name"
          className="showcase-name-field"
          disabled={savingNewCollection}
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            onNewCollectionNameChange?.(event.target.value);
          }}
          onKeyDown={handleNewCollectionNameKeyDown}
          ref={(element: LockedHTMLInputElement | null): void => {
            Reflect.set(collectionNameFieldRef, "current", element);
          }}
          value={draftCollectionName}
        />
        <CollectionCommitPair
          cancelDisabled={savingNewCollection}
          onCancel={onCancelNewCollection ?? ((): void => {})}
          saveDisabled={savingNewCollection}
          saving={savingNewCollection}
        />
      </form>
    );
  },
  // The name field shown while the collection is being renamed from the menu.
  RenameCollectionForm = function RenameCollectionForm({
    cancelCollectionRename,
    collectionActionError,
    collectionRenameDraft,
    collectionRenameErrorId,
    collectionRenameFieldRef,
    handleCollectionRenameKeyDown,
    savingCollectionRename,
    setCollectionActionError,
    setCollectionRenameDraft,
    submitCollectionRename,
  }: RenameCollectionFormProperties): JSX.Element {
    let resolvedAriaDescribedby: string | undefined = collectionRenameErrorId,
      resolvedAriaInvalid: boolean | undefined = true;
    if (!collectionActionError) {
      resolvedAriaDescribedby = undefined;
      resolvedAriaInvalid = undefined;
    }
    return (
      <form
        className="collection-rename-form"
        onSubmit={submitCollectionRename}
      >
        <input
          aria-describedby={resolvedAriaDescribedby}
          aria-invalid={resolvedAriaInvalid}
          aria-label="Collection name"
          className="showcase-name-field"
          disabled={savingCollectionRename}
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            setCollectionRenameDraft(event.target.value);
            setCollectionActionError("");
          }}
          onKeyDown={handleCollectionRenameKeyDown}
          ref={(element: LockedHTMLInputElement | null): void => {
            Reflect.set(collectionRenameFieldRef, "current", element);
          }}
          value={collectionRenameDraft}
        />
        <CollectionCommitPair
          cancelDisabled={savingCollectionRename}
          onCancel={cancelCollectionRename}
          saveDisabled={savingCollectionRename}
          saving={savingCollectionRename}
        />
      </form>
    );
  },
  collectionHeadingFormsModule = {
    CollectionEditForm,
    NewCollectionForm,
    RenameCollectionForm,
  };

export default collectionHeadingFormsModule;
