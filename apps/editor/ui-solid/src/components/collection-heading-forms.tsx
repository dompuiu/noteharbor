/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Collection heading forms keep the input, commit pair and ARIA contract together. */
import type { JSX } from "@solidjs/web";
import type useCollectionEditing from "../lib/use-collection-editing";

type CollectionEditingModel = ReturnType<typeof useCollectionEditing>;

interface ModelProperties {
  readonly model: CollectionEditingModel;
}

interface CommitPairProperties {
  readonly cancelDisabled: boolean;
  readonly onCancel: () => void;
  readonly saveDisabled: boolean;
  readonly saving: boolean;
}

const CollectionSaveButton = function CollectionSaveButton(properties: {
    readonly disabled: boolean;
    readonly saving: boolean;
  }): JSX.Element {
    const label = (): string => {
      if (properties.saving) {
        return "Saving…";
      }
      return "Save";
    };
    return (
      <button
        class="button button-primary"
        disabled={properties.disabled}
        title="Save (Enter)"
        type="submit"
      >
        {label()}
      </button>
    );
  },
  CollectionCancelButton = function CollectionCancelButton(properties: {
    readonly disabled: boolean;
    readonly onCancel: () => void;
  }): JSX.Element {
    return (
      <button
        class="button"
        disabled={properties.disabled}
        onClick={(): void => {
          properties.onCancel();
        }}
        title="Cancel (Esc)"
        type="button"
      >
        Cancel
      </button>
    );
  },
  CollectionCommitPair = function CollectionCommitPair(
    properties: CommitPairProperties,
  ): JSX.Element {
    return (
      <>
        <CollectionSaveButton
          disabled={properties.saveDisabled}
          saving={properties.saving}
        />
        <CollectionCancelButton
          disabled={properties.cancelDisabled}
          onCancel={properties.onCancel}
        />
      </>
    );
  },
  CollectionEditForm = function CollectionEditForm(
    properties: ModelProperties,
  ): JSX.Element {
    return (
      <form
        class="collection-rename-form"
        onSubmit={(event): void => {
          properties.model.submitCollectionEdit(event);
        }}
      >
        <input
          aria-label="Collection name"
          class="showcase-name-field"
          disabled={properties.model.saving}
          onBlur={(): void => {
            properties.model.commitName();
          }}
          onInput={(event): void => {
            properties.model.changeName(event.currentTarget.value);
          }}
          onKeyDown={(event): void => {
            properties.model.handleNameKeyDown(event);
          }}
          ref={(element: LockedHTMLInputElement | null): void => {
            properties.model.nameFieldRef.current = element;
          }}
          value={properties.model.nameDraft}
        />
        <CollectionCommitPair
          cancelDisabled={properties.model.saving}
          onCancel={properties.model.handleCancel}
          saveDisabled={!properties.model.canSaveCollectionEdit}
          saving={properties.model.saving}
        />
      </form>
    );
  },
  NewCollectionForm = function NewCollectionForm(
    properties: ModelProperties,
  ): JSX.Element {
    return (
      <form
        class="collection-rename-form"
        onSubmit={(event): void => {
          properties.model.submitNewCollection(event);
        }}
      >
        <input
          aria-label="Collection name"
          class="showcase-name-field"
          disabled={properties.model.saving}
          onInput={(event): void => {
            properties.model.changeName(event.currentTarget.value);
          }}
          onKeyDown={(event): void => {
            properties.model.handleNewCollectionKeyDown(event);
          }}
          ref={(element: LockedHTMLInputElement | null): void => {
            properties.model.nameFieldRef.current = element;
          }}
          value={properties.model.nameDraft}
        />
        <CollectionCommitPair
          cancelDisabled={properties.model.saving}
          onCancel={properties.model.handleCancel}
          saveDisabled={properties.model.saving}
          saving={properties.model.saving}
        />
      </form>
    );
  },
  renameAria = function renameAria(model: CollectionEditingModel): {
    readonly describedBy: string | undefined;
    readonly invalid: "true" | undefined;
  } {
    if (model.collectionActionError.length > 0) {
      return {
        describedBy: model.collectionRenameErrorId,
        invalid: "true",
      };
    }
    return { describedBy: undefined, invalid: undefined };
  },
  RenameCollectionForm = function RenameCollectionForm(
    properties: ModelProperties,
  ): JSX.Element {
    return (
      <form
        class="collection-rename-form"
        onSubmit={(event): void => {
          properties.model.submitCollectionRename(event);
        }}
      >
        <input
          aria-describedby={renameAria(properties.model).describedBy}
          aria-invalid={renameAria(properties.model).invalid}
          aria-label="Collection name"
          class="showcase-name-field"
          disabled={properties.model.savingCollectionRename}
          onInput={(event): void => {
            properties.model.changeRenameDraft(event.currentTarget.value);
          }}
          onKeyDown={(event): void => {
            properties.model.handleCollectionRenameKeyDown(event);
          }}
          ref={(element: LockedHTMLInputElement | null): void => {
            properties.model.collectionRenameFieldRef.current = element;
          }}
          value={properties.model.collectionRenameDraft}
        />
        <CollectionCommitPair
          cancelDisabled={properties.model.savingCollectionRename}
          onCancel={properties.model.cancelCollectionRename}
          saveDisabled={properties.model.savingCollectionRename}
          saving={properties.model.savingCollectionRename}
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
