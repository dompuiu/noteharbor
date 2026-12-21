import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  RefObject,
} from "react";
import ActionsMenu from "./actions-menu";
import type DomainTypes from "../types/domain";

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
const CollectionCommitPair = function CollectionCommitPair({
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
  collectionRenameItem = function collectionRenameItem(
    onRenameCollection: CollectionHeadingProps["onRenameCollection"],
    startCollectionRename: () => void,
  ): ActionMenuItem | undefined {
    if (!onRenameCollection) {
      return undefined;
    }
    return {
      icon: "edit",
      key: "rename",
      label: "Rename",
      onSelect: startCollectionRename,
    };
  },
  collectionDeleteItem = function collectionDeleteItem(
    onDeleteCollection: CollectionHeadingProps["onDeleteCollection"],
    handleDeleteCollectionAction: () => void | Promise<void>,
    onRenameCollection: CollectionHeadingProps["onRenameCollection"],
  ): ActionMenuItem | undefined {
    if (!onDeleteCollection) {
      return undefined;
    }
    return {
      danger: true,
      icon: "delete",
      key: "delete",
      label: "Delete collection…",
      onSelect: () => void handleDeleteCollectionAction(),
      separated: Boolean(onRenameCollection),
    };
  },
  collectionTitleContent = function collectionTitleContent(
    props: CollectionHeadingProps,
  ): ReactNode {
    if (
      props.collection &&
      props.onRenameCollection &&
      !props.isNewCollection
    ) {
      return (
        <h1 aria-label={props.collection.name}>
          <button
            aria-label={`Rename collection: ${props.collection.name}`}
            className="collection-title-button"
            onClick={props.startCollectionRename}
            ref={props.collectionTitleButtonRef}
            title="Rename collection (e)"
            type="button"
          >
            {props.collection.name}
          </button>
        </h1>
      );
    }
    return <h1>{props.collection?.name ?? "Notes"}</h1>;
  },
  CollectionTitleRow = function CollectionTitleRow(
    props: CollectionHeadingProps,
  ) {
    const {
        collection,
        handleDeleteCollectionAction,
        isNewCollection,
        onDeleteCollection,
        onRenameCollection,
        startCollectionRename,
      } = props,
      actionItems = [
        collectionRenameItem(onRenameCollection, startCollectionRename),
        collectionDeleteItem(
          onDeleteCollection,
          handleDeleteCollectionAction,
          onRenameCollection,
        ),
      ].filter((item): item is ActionMenuItem => item != undefined),
      content = collectionTitleContent(props);
    return (
      <div className="collection-title-row">
        {content}
        {Boolean(
          collection &&
          !isNewCollection &&
          (onRenameCollection || onDeleteCollection),
        ) && <ActionsMenu items={actionItems} label="Collection actions" />}
      </div>
    );
  },
  headingContent = function headingContent(
    props: CollectionHeadingProps,
  ): ReactNode {
    if (props.isCollectionEditing) {
      return <CollectionEditForm {...props} />;
    }
    if (props.showingNewCollectionForm) {
      return <NewCollectionForm {...props} />;
    }
    if (props.renamingCollection) {
      return <RenameCollectionForm {...props} />;
    }
    return <CollectionTitleRow {...props} />;
  },
  headingActionsFor = function headingActionsFor(
    props: CollectionHeadingProps,
  ): ReactNode {
    if (!props.isCollectionEditing) {
      return undefined;
    }
    return (
      <div className="inline-actions">
        <button
          className="button button-danger"
          disabled={props.deletingCollectionEdit}
          onClick={props.onDeleteCollectionEdit ?? undefined}
          type="button"
        >
          Delete collection
        </button>
      </div>
    );
  },
  headingErrorFor = function headingErrorFor(
    props: CollectionHeadingProps,
  ): string {
    if (props.showingNewCollectionForm) {
      return props.newCollectionError;
    }
    if (props.isCollectionEditing) {
      return props.collectionEditError;
    }
    return props.collectionActionError;
  },
  headingErrorNotice = function headingErrorNotice(
    props: CollectionHeadingProps,
    errorText: string,
  ): ReactNode {
    if (!errorText) {
      return undefined;
    }
    let resolvedId;
    if (props.renamingCollection) {
      resolvedId = props.collectionRenameErrorId;
    } else {
      resolvedId = undefined;
    }
    return (
      <p className="error-text" id={resolvedId} role="alert">
        {errorText}
      </p>
    );
  },
  headingNoticeFor = function headingNoticeFor(
    props: CollectionHeadingProps,
  ): ReactNode {
    const errorText = headingErrorFor(props);
    if (!(
      (props.isCollectionEditing && props.collectionEditDialog) ||
      errorText
    )) {
      return undefined;
    }
    let content;
    if (errorText) {
      content = headingErrorNotice(props, errorText);
    } else {
      content = undefined;
    }
    return (
      <>
        {Boolean(props.isCollectionEditing && props.collectionEditDialog) &&
          props.collectionEditDialog}
        {content}
      </>
    );
  },
  // The collection's name, its rename and new-collection forms, and the notice
  // Under them. The card's rail carries only the view controls.
  CollectionHeading = function CollectionHeading(
    props: CollectionHeadingProps,
  ) {
    return (
      <div className="panel-heading panel-heading--compact">
        <div className="panel-heading-copy">
          {headingContent(props)}
          {headingNoticeFor(props)}
        </div>
        {headingActionsFor(props)}
      </div>
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface CollectionHeadingProps {
  canSaveCollectionEdit: boolean;
  collection: DomainTypes.Collection | undefined;
  collectionActionError: string;
  collectionEditDialog: ReactNode;
  collectionEditError: string;
  collectionEditFieldRef?: RefObject<HTMLInputElement | null>;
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
  onCancelCollectionEdit?: () => void;
  onCancelNewCollection?: () => void;
  onCollectionEditNameBlur?: () => void;
  onCollectionEditNameChange?: (name: string) => void;
  onCollectionEditNameKeyDown?: (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => void;
  onDeleteCollection?: () => void | Promise<void>;
  onDeleteCollectionEdit?: () => void | Promise<void>;
  onNewCollectionNameChange?: (name: string) => void;
  onRenameCollection?: (name: string) => void | Promise<void>;
  onSaveCollectionEdit?: () => void | Promise<void>;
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

export default CollectionHeading;
