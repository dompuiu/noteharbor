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
  }: CollectionHeadingProperties) {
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
    draftCollectionName,
    onCancelNewCollection,
    onNewCollectionNameChange,
    savingNewCollection,
  }: CollectionHeadingProperties) {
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
          value={draftCollectionName}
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
  }: CollectionHeadingProperties) {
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
    onRenameCollection: CollectionHeadingProperties["onRenameCollection"],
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
    onDeleteCollection: CollectionHeadingProperties["onDeleteCollection"],
    handleDeleteCollectionAction: () => void | Promise<void>,
    onRenameCollection: CollectionHeadingProperties["onRenameCollection"],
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
    properties: CollectionHeadingProperties,
  ): ReactNode {
    if (
      properties.collection &&
      properties.onRenameCollection &&
      !properties.isNewCollection
    ) {
      return (
        <h1 aria-label={properties.collection.name}>
          <button
            aria-label={`Rename collection: ${properties.collection.name}`}
            className="collection-title-button"
            onClick={properties.startCollectionRename}
            ref={properties.collectionTitleButtonRef}
            title="Rename collection (e)"
            type="button"
          >
            {properties.collection.name}
          </button>
        </h1>
      );
    }
    return <h1>{properties.collection?.name ?? "Notes"}</h1>;
  },
  CollectionTitleRow = function CollectionTitleRow(
    properties: CollectionHeadingProperties,
  ) {
    const {
        collection,
        handleDeleteCollectionAction,
        isNewCollection,
        onDeleteCollection,
        onRenameCollection,
        startCollectionRename,
      } = properties,
      actionItems = [
        collectionRenameItem(onRenameCollection, startCollectionRename),
        collectionDeleteItem(
          onDeleteCollection,
          handleDeleteCollectionAction,
          onRenameCollection,
        ),
      ].filter((item): item is ActionMenuItem => item != undefined),
      content = collectionTitleContent(properties);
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
    properties: CollectionHeadingProperties,
  ): ReactNode {
    if (properties.isCollectionEditing) {
      return <CollectionEditForm {...properties} />;
    }
    if (properties.showingNewCollectionForm) {
      return <NewCollectionForm {...properties} />;
    }
    if (properties.renamingCollection) {
      return <RenameCollectionForm {...properties} />;
    }
    return <CollectionTitleRow {...properties} />;
  },
  headingActionsFor = function headingActionsFor(
    properties: CollectionHeadingProperties,
  ): ReactNode {
    if (!properties.isCollectionEditing) {
      return undefined;
    }
    return (
      <div className="inline-actions">
        <button
          className="button button-danger"
          disabled={properties.deletingCollectionEdit}
          onClick={properties.onDeleteCollectionEdit ?? undefined}
          type="button"
        >
          Delete collection
        </button>
      </div>
    );
  },
  headingErrorFor = function headingErrorFor(
    properties: CollectionHeadingProperties,
  ): string {
    if (properties.showingNewCollectionForm) {
      return properties.draftCollectionError;
    }
    if (properties.isCollectionEditing) {
      return properties.collectionEditError;
    }
    return properties.collectionActionError;
  },
  headingErrorNotice = function headingErrorNotice(
    properties: CollectionHeadingProperties,
    errorText: string,
  ): ReactNode {
    if (!errorText) {
      return undefined;
    }
    let resolvedId;
    if (properties.renamingCollection) {
      resolvedId = properties.collectionRenameErrorId;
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
    properties: CollectionHeadingProperties,
  ): ReactNode {
    const errorText = headingErrorFor(properties);
    if (!(
      (properties.isCollectionEditing && properties.collectionEditDialog) ||
      errorText
    )) {
      return undefined;
    }
    let content;
    if (errorText) {
      content = headingErrorNotice(properties, errorText);
    } else {
      content = undefined;
    }
    return (
      <>
        {Boolean(
          properties.isCollectionEditing && properties.collectionEditDialog,
        ) && properties.collectionEditDialog}
        {content}
      </>
    );
  },
  // The collection's name, its rename and new-collection forms, and the notice
  // Under them. The card's rail carries only the view controls.
  CollectionHeading = function CollectionHeading(
    properties: CollectionHeadingProperties,
  ) {
    return (
      <div className="panel-heading panel-heading--compact">
        <div className="panel-heading-copy">
          {headingContent(properties)}
          {headingNoticeFor(properties)}
        </div>
        {headingActionsFor(properties)}
      </div>
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface CollectionHeadingProperties {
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
  draftCollectionError: string;
  draftCollectionName: string;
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
