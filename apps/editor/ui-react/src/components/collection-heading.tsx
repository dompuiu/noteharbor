import type { JSX, ReactNode } from "react";
import ActionsMenu from "./actions-menu";
import type DomainTypes from "../types/domain";
import collectionHeadingFormsModule from "./collection-heading-forms";

interface ActionMenuItem {
  readonly danger?: boolean;
  readonly icon: string;
  readonly key: string;
  readonly label: string;
  readonly onSelect: () => void;
  readonly separated?: boolean;
}

const { CollectionEditForm, NewCollectionForm, RenameCollectionForm } =
    collectionHeadingFormsModule,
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
            ref={(element: LockedHTMLButtonElement | null): void => {
              Reflect.set(
                properties.collectionTitleButtonRef,
                "current",
                element,
              );
            }}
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
  ): JSX.Element {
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
      ].filter((item): item is ActionMenuItem => item !== undefined),
      content = collectionTitleContent(properties);
    return (
      <div className="collection-title-row">
        {content}
        {Boolean(
          collection &&
          !isNewCollection &&
          (onRenameCollection ?? onDeleteCollection),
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
    let resolvedId: string | undefined = properties.collectionRenameErrorId;
    if (!properties.renamingCollection) {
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
    const errorText = headingErrorFor(properties),
      hasDialogContent = Boolean(
        properties.isCollectionEditing && properties.collectionEditDialog,
      ),
      content = headingErrorNotice(properties, errorText);
    if (!hasDialogContent && errorText === "") {
      return undefined;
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
  ): JSX.Element {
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
  readonly canSaveCollectionEdit: boolean;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionActionError: string;
  readonly collectionEditDialog: LockedReactNode;
  readonly collectionEditError: string;
  readonly collectionEditFieldRef?: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionEditName: string;
  readonly collectionNameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionRenameDraft: string;
  readonly collectionRenameErrorId: string;
  readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly deletingCollectionEdit: boolean;
  readonly handleCollectionRenameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleDeleteCollectionAction: () => void | Promise<void>;
  readonly handleNewCollectionNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleNewCollectionSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly isCollectionEditing: boolean;
  readonly isNewCollection: boolean;
  readonly loadingCollections: boolean;
  readonly draftCollectionError: string;
  readonly draftCollectionName: string;
  readonly onCancelCollectionEdit?: () => void;
  readonly onCancelNewCollection?: () => void;
  readonly onCollectionEditNameBlur?: () => void;
  readonly onCollectionEditNameChange?: (name: string) => void;
  readonly onCollectionEditNameKeyDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onDeleteCollection?: () => void | Promise<void>;
  readonly onDeleteCollectionEdit?: () => void | Promise<void>;
  readonly onNewCollectionNameChange?: (name: string) => void;
  readonly onRenameCollection?: (name: string) => void | Promise<void>;
  readonly onSaveCollectionEdit?: () => void | Promise<void>;
  readonly renamingCollection: boolean;
  readonly savingCollectionEdit: boolean;
  readonly savingCollectionRename: boolean;
  readonly savingNewCollection: boolean;
  readonly setCollectionActionError: (message: string) => void;
  readonly setCollectionRenameDraft: (name: string) => void;
  readonly showingNewCollectionForm: boolean;
  readonly startCollectionRename: () => void;
  readonly submitCollectionRename: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly cancelCollectionRename: () => void;
}

export default CollectionHeading;
