import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import actionsModule from "./collection-editing-actions";
import confirmAndDeleteCollection from "./collection-editing-delete";
import routesModule from "./routes";
import stateModule from "./collection-editing-state";

interface UseCollectionEditingOptions {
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

const { CATALOG_ROUTES } = routesModule,
  {
    collectionLandingRoute,
    commitCollectionName,
    leaveDraftCollection,
    requireCollection,
    saveCollection,
  } = actionsModule,
  { useCollectionEditingState } = stateModule,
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
  useCollectionEditing = function useCollectionEditing(
    options: UseCollectionEditingOptions,
  ): {
    changeName: (value: string) => void;
    changeNewCollectionName: (value: string) => void;
    commitName: () => void;
    deleting: boolean;
    dirty: boolean;
    handleCancel: () => void;
    handleDelete: () => Promise<void>;
    handleInlineDelete: () => Promise<void>;
    handleInlineRename: (name: string) => Promise<void>;
    handleNameKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    handleSave: () => Promise<void>;
    nameDraft: string;
    nameError: string;
    nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
    saveError: string;
    saving: boolean;
  } {
    const {
        beginPendingCollection,
        collection,
        collectionId,
        collections,
        confirm,
        confirmOpen,
        createCollection,
        deleteCollection,
        discardPendingCollection,
        editMode,
        isNew,
        loadingCollections,
        pendingCollection,
        renameCollection,
        toastHost,
        updatePendingCollectionName,
      } = options,
      {
        deleting,
        nameDraft,
        nameError,
        nameFieldRef,
        navigate,
        saveError,
        saving,
        setDeleting,
        setNameDraft,
        setNameError,
        setSaveError,
        setSaving,
      } = useCollectionEditingState({
        beginPendingCollection,
        collection,
        collectionId,
        editMode,
        isNew,
        pendingCollection,
      }),
      isDirty = isCollectionDirty({ collection, editMode, isNew, nameDraft }),
      clearErrors = function clearErrors(): void {
        setNameError("");
        setSaveError("");
      },
      changeName = function changeName(value: string): void {
        setNameDraft(value);
        clearErrors();
      },
      // The draft route's name is the provider's too, so the sidebar row follows
      // Every keystroke.
      changeNewCollectionName = function changeNewCollectionName(
        value: string,
      ): void {
        changeName(value);
        updatePendingCollectionName(value);
      },
      // In edit mode the name field is part of the draft: blur/Enter only validate
      // Locally, and Save persists the rename.
      commitName = function commitName(): void {
        commitCollectionName({
          collection,
          isNew,
          nameDraft,
          setNameDraft,
          setNameError,
        });
      },
      handleCancel = function handleCancel(): void {
        if (saving) {
          return;
        }

        // A draft collection has no view to return to: discard it and land on the
        // Last collection in the list (or home when the list is empty) so the
        // Sidebar row disappears with it.
        if (isNew) {
          leaveDraftCollection({
            collections,
            discardPendingCollection,
            navigate,
            toastHost,
          });
          return;
        }

        void navigate(CATALOG_ROUTES.collection(collectionId));
      },
      handleNameKeyDown = function handleNameKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (event.key === "Enter") {
          event.preventDefault();
          commitName();
          event.currentTarget.blur();
          return;
        }

        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        // Escape leaves edit mode entirely, exactly like Cancel: the draft is
        // Discarded and the view returns.
        handleCancel();
      },
      handleSave = async function handleSave(): Promise<void> {
        await saveCollection({
          collection,
          collectionId,
          confirmOpen,
          createCollection,
          editMode,
          isNew,
          loadingCollections,
          nameDraft,
          navigate,
          renameCollection,
          saving,
          setNameError,
          setSaveError,
          setSaving,
        });
      },
      handleInlineRename = async function handleInlineRename(
        name: string,
      ): Promise<void> {
        await renameCollection(requireCollection(collection).id, name);
      },
      handleInlineDelete = async function handleInlineDelete(): Promise<void> {
        const { nextCollectionId } = await deleteCollection(
          requireCollection(collection).id,
        );

        void navigate(collectionLandingRoute(nextCollectionId));
      },
      handleDelete = async function handleDelete(): Promise<void> {
        if (!collection || deleting) {
          return;
        }

        await confirmAndDeleteCollection({
          collection,
          confirm,
          deleteCollection,
          navigate,
          setDeleting,
          setNameError,
        });
      };

    return {
      changeName,
      changeNewCollectionName,
      commitName,
      deleting,
      dirty: isDirty,
      handleCancel,
      handleDelete,
      handleInlineDelete,
      handleInlineRename,
      handleNameKeyDown,
      handleSave,
      nameDraft,
      nameError,
      nameFieldRef,
      saveError,
      saving,
    };
  };

export default useCollectionEditing;
