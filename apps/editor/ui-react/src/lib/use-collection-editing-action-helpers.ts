import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import actionsModule from "./collection-editing-actions";
import confirmAndDeleteCollection from "./collection-editing-delete";
import routesModule from "./routes";
import type stateModule from "./collection-editing-state";

interface CollectionEditingOptions {
  readonly beginPendingCollection: () => void;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly collections: readonly DomainTypes.Collection[];
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly confirmOpen: boolean;
  readonly createCollection: CollectionsContextValue["createCollection"];
  readonly deleteCollection: CollectionsContextValue["deleteCollection"];
  readonly discardPendingCollection: () => boolean;
  readonly editMode: boolean;
  readonly isNew: boolean;
  readonly loadingCollections: boolean;
  readonly pendingCollection: { readonly name: string } | undefined;
  readonly renameCollection: CollectionsContextValue["renameCollection"];
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly updatePendingCollectionName: (name: string) => void;
}

interface CollectionDirtyOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly editMode: boolean;
  readonly isNew: boolean;
  readonly nameDraft: string;
}

interface CollectionEditingStateSlice {
  readonly deleting: boolean;
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly navigate: ReturnType<
    typeof stateModule.useCollectionEditingState
  >["navigate"];
  readonly saveError: string;
  readonly saving: boolean;
  readonly setDeleting: (isDeleting: boolean) => void;
  readonly setNameDraft: (name: string) => void;
  readonly setNameError: (message: string) => void;
  readonly setSaveError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
}

const { CATALOG_ROUTES } = routesModule,
  {
    collectionLandingRoute,
    commitCollectionName,
    leaveDraftCollection,
    requireCollection,
    saveCollection,
  } = actionsModule,
  isCollectionDirty = function isCollectionDirty({
    collection,
    editMode,
    isNew,
    nameDraft,
  }: CollectionDirtyOptions): boolean {
    const trimmedDraft = nameDraft.trim();

    if (isNew) {
      return editMode && trimmedDraft !== "";
    }

    if (!editMode || !collection) {
      return false;
    }

    return trimmedDraft !== "" && trimmedDraft !== collection.name;
  },
  isCollectionEditingDirty = function isCollectionEditingDirty(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): boolean {
    return isCollectionDirty({
      collection: options.collection,
      editMode: options.editMode,
      isNew: options.isNew,
      nameDraft: state.nameDraft,
    });
  },
  createChangeNameHandler = function createChangeNameHandler(
    state: Readonly<CollectionEditingStateSlice>,
  ): (value: string) => void {
    return function changeName(value: string): void {
      state.setNameDraft(value);
      state.setNameError("");
      state.setSaveError("");
    };
  },
  createChangeNewCollectionNameHandler =
    function createChangeNewCollectionNameHandler(
      changeName: (value: string) => void,
      updatePendingCollectionName: (name: string) => void,
    ): (value: string) => void {
      return function changeNewCollectionName(value: string): void {
        changeName(value);
        updatePendingCollectionName(value);
      };
    },
  createCommitNameHandler = function createCommitNameHandler(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): () => void {
    return function commitName(): void {
      commitCollectionName({
        collection: options.collection,
        isNew: options.isNew,
        nameDraft: state.nameDraft,
        setNameDraft: state.setNameDraft,
        setNameError: state.setNameError,
      });
    };
  },
  leaveNewCollectionDraft = function leaveNewCollectionDraft(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): void {
    leaveDraftCollection({
      collections: options.collections,
      discardPendingCollection: options.discardPendingCollection,
      navigate: state.navigate,
      toastHost: options.toastHost,
    });
  },
  createHandleCancelHandler = function createHandleCancelHandler(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): () => void {
    return function handleCancel(): void {
      if (state.saving) {
        return;
      }

      if (options.isNew) {
        leaveNewCollectionDraft(options, state);
        return;
      }

      void state.navigate(CATALOG_ROUTES.collection(options.collectionId));
    };
  },
  handleEnterNameKey = function handleEnterNameKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    commitName: () => void,
  ): void {
    event.preventDefault();
    commitName();
    event.currentTarget.blur();
  },
  handleEscapeNameKey = function handleEscapeNameKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    handleCancel: () => void,
  ): void {
    event.preventDefault();
    event.stopPropagation();
    handleCancel();
  },
  createHandleNameKeyDownHandler = function createHandleNameKeyDownHandler(
    commitName: () => void,
    handleCancel: () => void,
  ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
    return function handleNameKeyDown(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): void {
      if (event.key === "Enter") {
        handleEnterNameKey(event, commitName);
        return;
      }

      if (event.key === "Escape") {
        handleEscapeNameKey(event, handleCancel);
      }
    };
  },
  createHandleSaveHandler = function createHandleSaveHandler(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): () => Promise<void> {
    return async function handleSave(): Promise<void> {
      await saveCollection({ ...options, ...state });
    };
  },
  createHandleInlineRenameHandler = function createHandleInlineRenameHandler(
    options: Readonly<CollectionEditingOptions>,
  ): (name: string) => Promise<void> {
    return async function handleInlineRename(name: string): Promise<void> {
      await options.renameCollection(
        requireCollection(options.collection).id,
        name,
      );
    };
  },
  createHandleInlineDeleteHandler = function createHandleInlineDeleteHandler(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): () => Promise<void> {
    return async function handleInlineDelete(): Promise<void> {
      const { nextCollectionId } = await options.deleteCollection(
        requireCollection(options.collection).id,
      );
      void state.navigate(collectionLandingRoute(nextCollectionId));
    };
  },
  createHandleDeleteHandler = function createHandleDeleteHandler(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): () => Promise<void> {
    return async function handleDelete(): Promise<void> {
      if (!options.collection || state.deleting) {
        return;
      }

      await confirmAndDeleteCollection({
        collection: options.collection,
        confirm: options.confirm,
        deleteCollection: options.deleteCollection,
        navigate: state.navigate,
        setDeleting: state.setDeleting,
        setNameError: state.setNameError,
      });
    };
  },
  collectionEditingActionHelpersModule = {
    createChangeNameHandler,
    createChangeNewCollectionNameHandler,
    createCommitNameHandler,
    createHandleCancelHandler,
    createHandleDeleteHandler,
    createHandleInlineDeleteHandler,
    createHandleInlineRenameHandler,
    createHandleNameKeyDownHandler,
    createHandleSaveHandler,
    isCollectionEditingDirty,
  };

export default collectionEditingActionHelpersModule;
