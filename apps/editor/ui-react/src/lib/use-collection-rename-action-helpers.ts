import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import collectionDeleteConfirmation from "./collection-actions";
import errorsModule from "./errors";

interface ConfirmOptions {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface CollectionRenameOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number | undefined;
  readonly confirm: (options: ConfirmOptions) => Promise<boolean>;
  readonly isNewCollection: boolean;
  readonly onCancelNewCollection?: () => void;
  readonly onDeleteCollection?: () => void | Promise<void>;
  readonly onRenameCollection?: (name: string) => void | Promise<void>;
  readonly onSaveNewCollection?: () => void | Promise<void>;
}

interface CollectionRenameFormState {
  readonly collectionActionError: string;
  readonly collectionRenameDraft: string;
  readonly renamingCollection: boolean;
  readonly savingCollectionRename: boolean;
  readonly setCollectionActionError: Dispatch<SetStateAction<string>>;
  readonly setCollectionRenameDraft: Dispatch<SetStateAction<string>>;
  readonly setRenamingCollection: Dispatch<SetStateAction<boolean>>;
  readonly setSavingCollectionRename: Dispatch<SetStateAction<boolean>>;
}

interface CollectionRenameSubmission {
  readonly renameCollection: (name: string) => void | Promise<void>;
  readonly trimmed: string;
}

const { errorDetail } = errorsModule,
  resetCollectionRenameForm = function resetCollectionRenameForm(
    state: Readonly<CollectionRenameFormState>,
  ): void {
    state.setRenamingCollection(false);
    state.setCollectionRenameDraft("");
    state.setCollectionActionError("");
  },
  cancelCollectionRenameState = function cancelCollectionRenameState(
    state: Readonly<CollectionRenameFormState>,
  ): void {
    if (state.savingCollectionRename) {
      return;
    }

    resetCollectionRenameForm(state);
  },
  createHandleNewCollectionSubmitHandler =
    function createHandleNewCollectionSubmitHandler(
      options: Readonly<CollectionRenameOptions>,
    ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
      return function handleNewCollectionSubmit(
        event: LockedReactFormEvent<LockedHTMLFormElement>,
      ): void {
        event.preventDefault();
        void options.onSaveNewCollection?.();
      };
    },
  createHandleNewCollectionNameKeyDownHandler =
    function createHandleNewCollectionNameKeyDownHandler(
      options: Readonly<CollectionRenameOptions>,
    ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
      return function handleNewCollectionNameKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        options.onCancelNewCollection?.();
      };
    },
  createStartCollectionRenameHandler =
    function createStartCollectionRenameHandler(
      options: Readonly<CollectionRenameOptions>,
      state: Readonly<CollectionRenameFormState>,
    ): () => void {
      return function startCollectionRename(): void {
        if (!options.collection || !options.onRenameCollection) {
          return;
        }

        state.setRenamingCollection(true);
        state.setCollectionRenameDraft(options.collection.name);
        state.setCollectionActionError("");
      };
    },
  createCancelCollectionRenameHandler =
    function createCancelCollectionRenameHandler(
      state: Readonly<CollectionRenameFormState>,
    ): () => void {
      return function cancelCollectionRename(): void {
        cancelCollectionRenameState(state);
      };
    },
  commitCollectionRename = async function commitCollectionRename(
    renameCollection: (name: string) => void | Promise<void>,
    trimmed: string,
    state: Readonly<CollectionRenameFormState>,
  ): Promise<void> {
    state.setSavingCollectionRename(true);
    state.setCollectionActionError("");

    try {
      await renameCollection(trimmed);
      state.setRenamingCollection(false);
      state.setCollectionRenameDraft("");
    } catch (error) {
      state.setCollectionActionError(
        errorDetail(error) || "Could not rename the collection.",
      );
    }
    state.setSavingCollectionRename(false);
  },
  readCollectionRenameSubmission = function readCollectionRenameSubmission(
    options: Readonly<CollectionRenameOptions>,
    state: Readonly<CollectionRenameFormState>,
  ): CollectionRenameSubmission | undefined {
    const { collection, onRenameCollection } = options,
      trimmed = state.collectionRenameDraft.trim();
    if (!collection || !onRenameCollection || state.savingCollectionRename) {
      return undefined;
    }

    if (!trimmed) {
      state.setCollectionActionError("A collection name is required.");
      return undefined;
    }

    return { renameCollection: onRenameCollection, trimmed };
  },
  submitCollectionRenameAction = async function submitCollectionRenameAction(
    options: Readonly<CollectionRenameOptions>,
    state: Readonly<CollectionRenameFormState>,
  ): Promise<void> {
    const submission = readCollectionRenameSubmission(options, state);
    if (submission === undefined) {
      return;
    }

    if (submission.trimmed === options.collection?.name) {
      cancelCollectionRenameState(state);
      return;
    }

    await commitCollectionRename(
      submission.renameCollection,
      submission.trimmed,
      state,
    );
  },
  createSubmitCollectionRenameHandler =
    function createSubmitCollectionRenameHandler(
      options: Readonly<CollectionRenameOptions>,
      state: Readonly<CollectionRenameFormState>,
    ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => Promise<void> {
      return async function submitCollectionRename(
        event: LockedReactFormEvent<LockedHTMLFormElement>,
      ): Promise<void> {
        event.preventDefault();
        await submitCollectionRenameAction(options, state);
      };
    },
  createHandleCollectionRenameKeyDownHandler =
    function createHandleCollectionRenameKeyDownHandler(
      cancelCollectionRename: () => void,
    ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
      return function handleCollectionRenameKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        cancelCollectionRename();
      };
    },
  deleteCollectionAction = async function deleteCollectionAction(
    onDeleteCollection: () => void | Promise<void>,
    state: Readonly<CollectionRenameFormState>,
  ): Promise<void> {
    try {
      await onDeleteCollection();
    } catch (error) {
      state.setCollectionActionError(
        errorDetail(error) || "Could not delete the collection.",
      );
    }
  },
  doesConfirmCollectionDelete = async function doesConfirmCollectionDelete(
    collection: Readonly<DomainTypes.Collection>,
    doesConfirm: (options: ConfirmOptions) => Promise<boolean>,
  ): Promise<boolean> {
    return doesConfirm(collectionDeleteConfirmation(collection.name));
  },
  deleteCollectionWithConfirmation =
    async function deleteCollectionWithConfirmation(
      options: Readonly<CollectionRenameOptions>,
      state: Readonly<CollectionRenameFormState>,
      titleReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    ): Promise<void> {
      const { collection, onDeleteCollection } = options;
      if (!collection || !onDeleteCollection) {
        return;
      }

      state.setCollectionActionError("");
      if (!(await doesConfirmCollectionDelete(collection, options.confirm))) {
        titleReference.current?.focus();
        return;
      }

      await deleteCollectionAction(onDeleteCollection, state);
    },
  createHandleDeleteCollectionAction =
    function createHandleDeleteCollectionAction(
      options: Readonly<CollectionRenameOptions>,
      state: Readonly<CollectionRenameFormState>,
      titleReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    ): () => Promise<void> {
      return async function handleDeleteCollectionAction(): Promise<void> {
        await deleteCollectionWithConfirmation(options, state, titleReference);
      };
    },
  collectionRenameActionHelpersModule = {
    cancelCollectionRenameState,
    createCancelCollectionRenameHandler,
    createHandleCollectionRenameKeyDownHandler,
    createHandleDeleteCollectionAction,
    createHandleNewCollectionNameKeyDownHandler,
    createHandleNewCollectionSubmitHandler,
    createStartCollectionRenameHandler,
    createSubmitCollectionRenameHandler,
    resetCollectionRenameForm,
  };

export default collectionRenameActionHelpersModule;
