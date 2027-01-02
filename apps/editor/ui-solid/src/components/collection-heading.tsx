/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Collection heading composes its title, forms, actions menu and notice for one editing model. */
import { Match, Show, Switch } from "solid-js";
import ActionsMenu from "./actions-menu";
import type ActionsMenuTypes from "./actions-menu.types";
import type { JSX } from "@solidjs/web";
import collectionHeadingFormsModule from "./collection-heading-forms";
import type useCollectionEditing from "../lib/use-collection-editing";

type CollectionEditingModel = ReturnType<typeof useCollectionEditing>;
type ActionsMenuItem = ActionsMenuTypes["ActionsMenuItem"];

interface CollectionHeadingProperties {
  readonly model: CollectionEditingModel;
}

const { CollectionEditForm, NewCollectionForm, RenameCollectionForm } =
    collectionHeadingFormsModule,
  collectionTitleButtonReferenceSetter =
    function collectionTitleButtonReferenceSetter(
      model: CollectionEditingModel,
    ): (element: LockedHTMLButtonElement | null) => void {
      return function setTitleButton(
        element: LockedHTMLButtonElement | null,
      ): void {
        model.collectionTitleButtonRef.current = element;
      };
    },
  collectionActionItems = function collectionActionItems(
    model: CollectionEditingModel,
  ): readonly ActionsMenuItem[] {
    return [
      {
        icon: "edit",
        key: "rename",
        label: "Rename",
        onSelect: model.startCollectionRename,
      },
      {
        danger: true,
        icon: "delete",
        key: "delete",
        label: "Delete collection…",
        onSelect: (): void => {
          void model.handleDeleteCollectionAction();
        },
        separated: true,
      },
    ];
  },
  CollectionRenameButton = function CollectionRenameButton(
    properties: CollectionHeadingProperties,
  ): JSX.Element {
    return (
      <h1 aria-label={properties.model.currentName}>
        <button
          aria-label={`Rename collection: ${properties.model.currentName}`}
          class="collection-title-button"
          onClick={(): void => {
            properties.model.startCollectionRename();
          }}
          ref={collectionTitleButtonReferenceSetter(properties.model)}
          title="Rename collection (e)"
          type="button"
        >
          {properties.model.currentName}
        </button>
      </h1>
    );
  },
  CollectionTitleRow = function CollectionTitleRow(
    properties: CollectionHeadingProperties,
  ): JSX.Element {
    const hasCollection = (): boolean =>
      properties.model.collection !== undefined;
    return (
      <div class="collection-title-row">
        <Show
          fallback={<h1>{properties.model.currentName}</h1>}
          when={hasCollection()}
        >
          <>
            <CollectionRenameButton model={properties.model} />
            <ActionsMenu
              items={collectionActionItems(properties.model)}
              label="Collection actions"
            />
          </>
        </Show>
      </div>
    );
  },
  HeadingContent = function HeadingContent(
    properties: CollectionHeadingProperties,
  ): JSX.Element {
    return (
      <Switch fallback={<CollectionTitleRow model={properties.model} />}>
        <Match when={properties.model.isCollectionEditing}>
          <CollectionEditForm model={properties.model} />
        </Match>
        <Match when={properties.model.isNew}>
          <NewCollectionForm model={properties.model} />
        </Match>
        <Match when={properties.model.renamingCollection}>
          <RenameCollectionForm model={properties.model} />
        </Match>
      </Switch>
    );
  },
  HeadingActions = function HeadingActions(
    properties: CollectionHeadingProperties,
  ): JSX.Element {
    return (
      <Show when={properties.model.isCollectionEditing}>
        <div class="inline-actions">
          <button
            class="button button-danger"
            disabled={properties.model.deleting}
            onClick={(): void => {
              void properties.model.handleDelete();
            }}
            type="button"
          >
            Delete collection
          </button>
        </div>
      </Show>
    );
  },
  HeadingNotice = function HeadingNotice(
    properties: CollectionHeadingProperties,
  ): JSX.Element {
    const noticeId = (): string | undefined => {
      if (properties.model.renamingCollection) {
        return properties.model.collectionRenameErrorId;
      }
      return undefined;
    };
    return (
      <Show when={properties.model.errorText.length > 0}>
        <p class="error-text" id={noticeId()} role="alert">
          {properties.model.errorText}
        </p>
      </Show>
    );
  },
  CollectionHeading = function CollectionHeading(
    properties: CollectionHeadingProperties,
  ): JSX.Element {
    return (
      <div class="panel-heading panel-heading--compact">
        <div class="panel-heading-copy">
          <HeadingContent model={properties.model} />
          <HeadingNotice model={properties.model} />
        </div>
        <HeadingActions model={properties.model} />
      </div>
    );
  };

export default CollectionHeading;
