"use no memo";

import type CollectionEditingTypes from "./use-collection-editing-types";
import collectionEditingActionHelpersModule from "./use-collection-editing-action-helpers";
import stateModule from "./collection-editing-state";

type CollectionEditingOptions =
  CollectionEditingTypes["CollectionEditingOptions"];
type CollectionEditingStateSlice =
  CollectionEditingTypes["CollectionEditingStateSlice"];
type CollectionEditingFields =
  CollectionEditingTypes["CollectionEditingFields"];
type CollectionEditingNameActions =
  CollectionEditingTypes["CollectionEditingNameActions"];
type CollectionEditingCancelActions =
  CollectionEditingTypes["CollectionEditingCancelActions"];
type CollectionEditingPersistenceActions =
  CollectionEditingTypes["CollectionEditingPersistenceActions"];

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
