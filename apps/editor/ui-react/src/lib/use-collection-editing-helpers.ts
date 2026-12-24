import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import collectionEditingActionHelpersModule from "./use-collection-editing-action-helpers";
import stateModule from "./collection-editing-state";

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

interface CollectionEditingFields {
  readonly deleting: boolean;
  readonly dirty: boolean;
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly saveError: string;
  readonly saving: boolean;
}

interface CollectionEditingNameActions {
  readonly changeName: (value: string) => void;
  readonly changeNewCollectionName: (value: string) => void;
  readonly commitName: () => void;
}

interface CollectionEditingCancelActions {
  readonly handleCancel: () => void;
  readonly handleNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
}

interface CollectionEditingPersistenceActions {
  readonly handleDelete: () => Promise<void>;
  readonly handleInlineDelete: () => Promise<void>;
  readonly handleInlineRename: (name: string) => Promise<void>;
  readonly handleSave: () => Promise<void>;
}

const {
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
  } = collectionEditingActionHelpersModule,
  { useCollectionEditingState } = stateModule,
  useCollectionEditingStateFromOptions =
    function useCollectionEditingStateFromOptions(
      options: Readonly<CollectionEditingOptions>,
    ): ReturnType<typeof useCollectionEditingState> {
      return useCollectionEditingState({
        beginPendingCollection: options.beginPendingCollection,
        collection: options.collection,
        collectionId: options.collectionId,
        editMode: options.editMode,
        isNew: options.isNew,
        pendingCollection: options.pendingCollection,
      });
    },
  useCollectionEditingNameActions = function useCollectionEditingNameActions(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): CollectionEditingNameActions {
    const changeName = createChangeNameHandler(state);
    return {
      changeName,
      changeNewCollectionName: createChangeNewCollectionNameHandler(
        changeName,
        options.updatePendingCollectionName,
      ),
      commitName: createCommitNameHandler(options, state),
    };
  },
  useCollectionEditingCancelActions =
    function useCollectionEditingCancelActions(
      options: Readonly<CollectionEditingOptions>,
      state: Readonly<CollectionEditingStateSlice>,
    ): CollectionEditingCancelActions {
      const handleCancel = createHandleCancelHandler(options, state);
      return {
        handleCancel,
        handleNameKeyDown: createHandleNameKeyDownHandler(
          createCommitNameHandler(options, state),
          handleCancel,
        ),
      };
    },
  useCollectionEditingPersistenceActions =
    function useCollectionEditingPersistenceActions(
      options: Readonly<CollectionEditingOptions>,
      state: Readonly<CollectionEditingStateSlice>,
    ): CollectionEditingPersistenceActions {
      return {
        handleDelete: createHandleDeleteHandler(options, state),
        handleInlineDelete: createHandleInlineDeleteHandler(options, state),
        handleInlineRename: createHandleInlineRenameHandler(options),
        handleSave: createHandleSaveHandler(options, state),
      };
    },
  useCollectionEditingActions = function useCollectionEditingActions(
    options: Readonly<CollectionEditingOptions>,
    state: Readonly<CollectionEditingStateSlice>,
  ): CollectionEditingNameActions &
    CollectionEditingCancelActions &
    CollectionEditingPersistenceActions {
    const nameActions = useCollectionEditingNameActions(options, state),
      cancelActions = useCollectionEditingCancelActions(options, state),
      persistenceActions = useCollectionEditingPersistenceActions(
        options,
        state,
      );
    return { ...nameActions, ...cancelActions, ...persistenceActions };
  },
  selectCollectionEditingFields = function selectCollectionEditingFields(
    state: Readonly<CollectionEditingStateSlice>,
    isDirty: boolean,
  ): CollectionEditingFields {
    return {
      deleting: state.deleting,
      dirty: isDirty,
      nameDraft: state.nameDraft,
      nameError: state.nameError,
      nameFieldRef: state.nameFieldRef,
      saveError: state.saveError,
      saving: state.saving,
    };
  },
  useCollectionEditingController = function useCollectionEditingController(
    options: Readonly<CollectionEditingOptions>,
  ): CollectionEditingFields &
    CollectionEditingNameActions &
    CollectionEditingCancelActions &
    CollectionEditingPersistenceActions {
    const state = useCollectionEditingStateFromOptions(options),
      isDirty = isCollectionEditingDirty(options, state),
      actions = useCollectionEditingActions(options, state);
    return { ...selectCollectionEditingFields(state, isDirty), ...actions };
  },
  collectionEditingHelpersModule = {
    useCollectionEditingController,
  };

export default collectionEditingHelpersModule;
