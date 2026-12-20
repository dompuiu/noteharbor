import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  RefObject,
} from "react";
import { ActionsMenu } from "./ActionsMenu";
import type { Collection } from "../types/domain";

interface ActionMenuItem {
  danger?: boolean;
  icon: string;
  key: string;
  label: string;
  onSelect: () => void;
  separated?: boolean;
}

// The save/cancel pair under every collection name form. One component keeps
// The three drafts (edit, new, rename) reading alike.
let CollectionCommitPair = function CollectionCommitPair({
    cancelDisabled,
    onCancel,
    saveDisabled,
    saving,
  }: {
    cancelDisabled: boolean;
    onCancel: () => void;
    saveDisabled: boolean;
    saving: boolean;
  }) {
    let content;
    if (saving) {
      content = "Saving…";
    } else {
      content = "Save";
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
  }: CollectionHeadingProps) {
    return (
      <form
        className="collection-rename-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onSaveCollectionEdit?.();
        }}
      >
        <input
          aria-label="Collection name"
          className="showcase-name-field"
          disabled={savingCollectionEdit}
          onBlur={onCollectionEditNameBlur ?? undefined}
          onChange={(event) => onCollectionEditNameChange?.(event.target.value)}
          onKeyDown={onCollectionEditNameKeyDown ?? undefined}
          ref={collectionEditFieldRef}
          value={collectionEditName}
        />
        <CollectionCommitPair
          cancelDisabled={savingCollectionEdit}
          onCancel={onCancelCollectionEdit ?? (() => {})}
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
    newCollectionName,
    onCancelNewCollection,
    onNewCollectionNameChange,
    savingNewCollection,
  }: CollectionHeadingProps) {
    return (
      <form
        className="collection-rename-form"
        onSubmit={handleNewCollectionSubmit}
      >
        <input
          aria-label="Collection name"
          className="showcase-name-field"
          disabled={savingNewCollection}
          onChange={(event) => {
            onNewCollectionNameChange?.(event.target.value);
          }}
          onKeyDown={handleNewCollectionNameKeyDown}
          ref={collectionNameFieldRef}
          value={newCollectionName}
        />
        <CollectionCommitPair
          cancelDisabled={savingNewCollection}
          onCancel={onCancelNewCollection ?? (() => {})}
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
  }: CollectionHeadingProps) {
    let resolvedAriaDescribedby, resolvedAriaInvalid;
    if (collectionActionError) {
      resolvedAriaDescribedby = collectionRenameErrorId;
    } else {
      resolvedAriaDescribedby = undefined;
    }

    if (collectionActionError) {
      resolvedAriaInvalid = true;
    } else {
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
          onChange={(event) => {
            setCollectionRenameDraft(event.target.value);
            setCollectionActionError("");
          }}
          onKeyDown={handleCollectionRenameKeyDown}
          ref={collectionRenameFieldRef}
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
  // The resting heading: the name as a rename button, plus the collection
  // Actions menu.
  CollectionTitleRow = function CollectionTitleRow({
    collection,
    collectionTitleButtonRef,
    handleDeleteCollectionAction,
    isNewCollection,
    onDeleteCollection,
    onRenameCollection,
    startCollectionRename,
  }: CollectionHeadingProps) {
    let collectionActionItems: ActionMenuItem[], value, value2, content;

    if (onRenameCollection) {
      value = {
        icon: "edit",
        key: "rename",
        label: "Rename",
        onSelect: startCollectionRename,
      };
    } else {
      value = null;
    }

    if (onDeleteCollection) {
      value2 = {
        danger: true,
        icon: "delete",
        key: "delete",
        label: "Delete collection…",
        onSelect: () => void handleDeleteCollectionAction(),
        separated: Boolean(onRenameCollection),
      };
    } else {
      value2 = null;
    }
    collectionActionItems = [value, value2].filter(
      (item): item is NonNullable<typeof item> => item != null,
    );

    if (collection && onRenameCollection && !isNewCollection) {
      content = (
        <h1 aria-label={collection.name}>
          <button
            aria-label={`Rename collection: ${collection.name}`}
            className="collection-title-button"
            onClick={startCollectionRename}
            ref={collectionTitleButtonRef}
            title="Rename collection (e)"
            type="button"
          >
            {collection.name}
          </button>
        </h1>
      );
    } else {
      content = <h1>{collection?.name ?? "Notes"}</h1>;
    }
    return (
      <div className="collection-title-row">
        {content}
        {Boolean(
          collection &&
          !isNewCollection &&
          (onRenameCollection || onDeleteCollection),
        ) && (
          <ActionsMenu
            items={collectionActionItems}
            label="Collection actions"
          />
        )}
      </div>
    );
  };

// The collection's name, its rename and new-collection forms, and the notice
// Under them. The card's rail carries only the view controls.
export const CollectionHeading = function CollectionHeading(
  props: CollectionHeadingProps,
) {
  const {
    collectionActionError,
    collectionEditDialog,
    collectionEditError,
    collectionRenameErrorId,
    deletingCollectionEdit,
    isCollectionEditing,
    newCollectionError,
    onDeleteCollectionEdit,
    renamingCollection,
    showingNewCollectionForm,
  } = props;
  let heading, headingActions, headingErrorText, headingNotice;
  if (isCollectionEditing) {
    heading = <CollectionEditForm {...props} />;
  } else {
    if (showingNewCollectionForm) {
      heading = <NewCollectionForm {...props} />;
    } else {
      if (renamingCollection) {
        heading = <RenameCollectionForm {...props} />;
      } else {
        heading = <CollectionTitleRow {...props} />;
      }
    }
  }

  if (isCollectionEditing) {
    headingActions = (
      <div className="inline-actions">
        <button
          className="button button-danger"
          disabled={deletingCollectionEdit}
          onClick={onDeleteCollectionEdit ?? undefined}
          type="button"
        >
          Delete collection
        </button>
      </div>
    );
  } else {
    headingActions = null;
  }

  // The error a collection form owns, computed once: only one of the three
  // Drafts can be open, and the line under the heading is absent when there is
  // Nothing to say.
  if (showingNewCollectionForm) {
    headingErrorText = newCollectionError;
  } else {
    if (isCollectionEditing) {
      headingErrorText = collectionEditError;
    } else {
      headingErrorText = collectionActionError;
    }
  }

  if ((isCollectionEditing && collectionEditDialog) || headingErrorText) {
    let content;
    if (headingErrorText) {
      let resolvedId;
      if (renamingCollection) {
        resolvedId = collectionRenameErrorId;
      } else {
        resolvedId = undefined;
      }
      content = (
        <p className="error-text" id={resolvedId} role="alert">
          {headingErrorText}
        </p>
      );
    } else {
      content = null;
    }
    headingNotice = (
      <>
        {Boolean(isCollectionEditing && collectionEditDialog) &&
          collectionEditDialog}
        {content}
      </>
    );
  } else {
    headingNotice = null;
  }

  return (
    <div className="panel-heading panel-heading--compact">
      <div className="panel-heading-copy">
        {heading}
        {headingNotice}
      </div>
      {headingActions}
    </div>
  );
};

export interface CollectionHeadingProps {
  canSaveCollectionEdit: boolean;
  collection: Collection | null;
  collectionActionError: string;
  collectionEditDialog: ReactNode;
  collectionEditError: string;
  collectionEditFieldRef?: RefObject<HTMLInputElement | null> | null;
  collectionEditName: string;
  collectionNameFieldRef: RefObject<HTMLInputElement | null>;
  collectionRenameDraft: string;
  collectionRenameErrorId: string;
  collectionRenameFieldRef: RefObject<HTMLInputElement | null>;
  collectionTitleButtonRef: RefObject<HTMLButtonElement | null>;
  deletingCollectionEdit: boolean;
  handleCollectionRenameKeyDown: (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => void;
  handleDeleteCollectionAction: () => void | Promise<void>;
  handleNewCollectionNameKeyDown: (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => void;
  handleNewCollectionSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isCollectionEditing: boolean;
  isNewCollection: boolean;
  loadingCollections: boolean;
  newCollectionError: string;
  newCollectionName: string;
  onCancelCollectionEdit?: (() => void) | null;
  onCancelNewCollection?: (() => void) | null;
  onCollectionEditNameBlur?: (() => void) | null;
  onCollectionEditNameChange?: ((name: string) => void) | null;
  onCollectionEditNameKeyDown?:
    | ((event: ReactKeyboardEvent<HTMLInputElement>) => void)
    | null;
  onDeleteCollection?: (() => void | Promise<void>) | null;
  onDeleteCollectionEdit?: (() => void | Promise<void>) | null;
  onNewCollectionNameChange?: ((name: string) => void) | null;
  onRenameCollection?: ((name: string) => void | Promise<void>) | null;
  onSaveCollectionEdit?: (() => void | Promise<void>) | null;
  renamingCollection: boolean;
  savingCollectionEdit: boolean;
  savingCollectionRename: boolean;
  savingNewCollection: boolean;
  setCollectionActionError: (message: string) => void;
  setCollectionRenameDraft: (name: string) => void;
  showingNewCollectionForm: boolean;
  startCollectionRename: () => void;
  submitCollectionRename: (event: FormEvent<HTMLFormElement>) => void;
  cancelCollectionRename: () => void;
}
