import { useEffect, useRef, useState } from "react";
import COLLECTION_DRAFT_DISCARDED from "./draft-messages";
import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import chooseLazy from "./choose-lazy";
import collectionDeleteConfirmation from "./collection-actions";
import errorsModule from "./errors";
import routesModule from "./routes";
import { useNavigate } from "react-router-dom";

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

interface CollectionEditingStateOptions {
  readonly beginPendingCollection: () => void;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly editMode: boolean;
  readonly isNew: boolean;
  readonly pendingCollection: { readonly name: string } | undefined;
}

interface CollectionEditingState {
  readonly currentName: string;
  readonly deleting: boolean;
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly saveError: string;
  readonly saving: boolean;
  readonly setDeleting: (isDeleting: boolean) => void;
  readonly setNameDraft: (name: string) => void;
  readonly setNameError: (message: string) => void;
  readonly setSaveError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
}

interface CommitCollectionNameOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly isNew: boolean;
  readonly nameDraft: string;
  readonly setNameDraft: (name: string) => void;
  readonly setNameError: (message: string) => void;
}

interface LeaveDraftCollectionOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly discardPendingCollection: () => boolean;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface CollectionSaveGate {
  readonly confirmOpen: boolean;
  readonly editMode: boolean;
  readonly isNew: boolean;
  readonly loadingCollections: boolean;
  readonly saving: boolean;
}

interface SaveCollectionOptions extends CollectionSaveGate {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly createCollection: CollectionsContextValue["createCollection"];
  readonly nameDraft: string;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly renameCollection: CollectionsContextValue["renameCollection"];
  readonly setNameError: (message: string) => void;
  readonly setSaveError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
}

interface SaveCollectionNowOptions extends SaveCollectionOptions {
  readonly trimmedName: string;
}

interface CreateSavedCollectionOptions {
  readonly createCollection: CollectionsContextValue["createCollection"];
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly setSaveError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
  readonly trimmedName: string;
}

interface PersistCollectionRenameOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly renameCollection: CollectionsContextValue["renameCollection"];
  readonly trimmedName: string;
}

interface ConfirmCollectionDeleteOptions {
  readonly collection: DomainTypes.Collection;
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly deleteCollection: CollectionsContextValue["deleteCollection"];
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly setDeleting: (isDeleting: boolean) => void;
  readonly setNameError: (message: string) => void;
}

interface ValidatedCollectionNameOptions {
  readonly nameDraft: string;
  readonly setNameError: (message: string) => void;
}

interface BeginCollectionSaveOptions {
  readonly setNameError: (message: string) => void;
  readonly setSaveError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
}

interface CollectionDirtyOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly editMode: boolean;
  readonly isNew: boolean;
  readonly nameDraft: string;
}

// Everything the collection screen does to one collection: the name draft
// And its field, Save, Cancel, Delete, and the two rename/delete paths the
// Notes table's own header drives in view mode. The screen keeps only the
// Routing between its three shapes (draft, view, edit).
const { CATALOG_ROUTES, DEFAULT_DESTINATION } = routesModule,
  { errorMessage } = errorsModule,
  commitCollectionName = function commitCollectionName({
    collection,
    isNew,
    nameDraft,
    setNameDraft,
    setNameError,
  }: CommitCollectionNameOptions): void {
    if (!collection && !isNew) {
      return;
    }

    const trimmed = nameDraft.trim();

    if (!trimmed) {
      setNameError("A collection name is required.");
      return;
    }

    setNameDraft(trimmed);
    setNameError("");
  },
  collectionLandingRoute = function collectionLandingRoute(
    nextCollectionId: number | undefined,
  ): string {
    if (nextCollectionId !== undefined) {
      return CATALOG_ROUTES.collection(nextCollectionId);
    }
    return DEFAULT_DESTINATION;
  },
  leaveDraftCollection = function leaveDraftCollection({
    collections,
    discardPendingCollection,
    navigate,
    toastHost,
  }: LeaveDraftCollectionOptions): void {
    if (discardPendingCollection()) {
      toastHost?.current?.show(COLLECTION_DRAFT_DISCARDED, "info");
    }

    void navigate(collectionLandingRoute(collections.at(-1)?.id));
  },
  requireCollection = function requireCollection(
    collection: DomainTypes.Collection | undefined,
  ): DomainTypes.Collection {
    if (!collection) {
      throw new Error("That collection no longer exists.");
    }

    return collection;
  },
  canSaveCollection = function canSaveCollection({
    confirmOpen,
    editMode,
    isNew,
    loadingCollections,
    saving,
  }: CollectionSaveGate): boolean {
    return (
      (editMode || isNew) && !saving && !loadingCollections && !confirmOpen
    );
  },
  validatedCollectionName = function validatedCollectionName({
    nameDraft,
    setNameError,
  }: ValidatedCollectionNameOptions): string | undefined {
    const trimmedName = nameDraft.trim();

    if (!trimmedName) {
      setNameError("A collection name is required.");
      return undefined;
    }

    return trimmedName;
  },
  beginCollectionSave = function beginCollectionSave({
    setNameError,
    setSaveError,
    setSaving,
  }: BeginCollectionSaveOptions): void {
    setSaving(true);
    setSaveError("");
    setNameError("");
  },
  requestedCollectionName = function requestedCollectionName(
    trimmedName: string,
  ): string | undefined {
    if (trimmedName.toLowerCase() === "collection") {
      return undefined;
    }
    return trimmedName;
  },
  createSavedCollection = async function createSavedCollection({
    createCollection,
    navigate,
    setSaveError,
    setSaving,
    trimmedName,
  }: CreateSavedCollectionOptions): Promise<void> {
    const requestedName = requestedCollectionName(trimmedName),
      created = await createCollection(requestedName),
      createdId = created.id as number | undefined;

    if (createdId === undefined) {
      setSaveError("Could not save the collection.");
      setSaving(false);
      return;
    }

    void navigate(CATALOG_ROUTES.collection(created.id));
    setSaving(false);
  },
  persistCollectionRename = async function persistCollectionRename({
    collection,
    collectionId,
    navigate,
    renameCollection,
    trimmedName,
  }: PersistCollectionRenameOptions): Promise<void> {
    if (collection && trimmedName !== collection.name) {
      await renameCollection(collection.id, trimmedName);
    }

    void navigate(CATALOG_ROUTES.collection(collectionId));
  },
  saveCollectionNow = async function saveCollectionNow({
    collection,
    collectionId,
    createCollection,
    isNew,
    navigate,
    renameCollection,
    setSaveError,
    setSaving,
    trimmedName,
  }: SaveCollectionNowOptions): Promise<void> {
    const persist = async function persist(): Promise<void> {
      if (isNew) {
        await createSavedCollection({
          createCollection,
          navigate,
          setSaveError,
          setSaving,
          trimmedName,
        });
        return;
      }

      await persistCollectionRename({
        collection,
        collectionId,
        navigate,
        renameCollection,
        trimmedName,
      });
    };

    try {
      await persist();
    } catch (error: unknown) {
      setSaveError(errorMessage(error) || "Could not save the collection.");
    }

    setSaving(false);
  },
  saveCollection = async function saveCollection(
    options: SaveCollectionOptions,
  ): Promise<void> {
    if (!canSaveCollection(options)) {
      return;
    }

    const trimmedName = validatedCollectionName(options);

    if (trimmedName === undefined) {
      return;
    }

    beginCollectionSave(options);
    await saveCollectionNow({
      ...options,
      trimmedName,
    });
  },
  confirmAndDeleteCollection = async function confirmAndDeleteCollection({
    collection,
    confirm,
    deleteCollection,
    navigate,
    setDeleting,
    setNameError,
  }: ConfirmCollectionDeleteOptions): Promise<void> {
    const confirmed = await confirm(
      collectionDeleteConfirmation(collection.name),
    );

    if (!confirmed) {
      return;
    }

    setDeleting(true);

    try {
      const { nextCollectionId } = await deleteCollection(collection.id);

      void navigate(collectionLandingRoute(nextCollectionId));
    } catch (error: unknown) {
      setNameError(errorMessage(error));
      setDeleting(false);
    }
  },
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
  useCollectionEditingState = function useCollectionEditingState({
    beginPendingCollection,
    collection,
    collectionId,
    editMode,
    isNew,
    pendingCollection,
  }: CollectionEditingStateOptions): CollectionEditingState {
    const navigate = useNavigate(),
      nameFieldReference = useRef<HTMLInputElement>(null),
      nameSource = chooseLazy(
        isNew,
        () => pendingCollection,
        () => collection,
      ),
      currentName = nameSource?.name ?? "Collection",
      [nameDraft, setNameDraft] = useState(currentName),
      [nameError, setNameError] = useState(""),
      [saveError, setSaveError] = useState(""),
      [saving, setSaving] = useState(false),
      [deleting, setDeleting] = useState(false);

    // Entering edit mode lands the cursor in the title field (focused and
    // Selected) so the name can be retyped at once. The `e` shortcut from view
    // Relies on this; Esc in the field leaves edit mode again. A not-yet-saved
    // Collection renders its own field, so a missing ref is simply a no-op here.
    useEffect(() => {
      if (!editMode) {
        return;
      }

      const field = nameFieldReference.current;

      if (!field) {
        return;
      }

      field.focus();
      field.select();
    }, [editMode, isNew, collectionId]);

    // The heading and the sidebar both read the provider's row, so a rename is
    // Reflected everywhere from one applied server row. Keep the local draft in
    // Step with it, but never clobber text the user is typing.
    useEffect(() => {
      if (document.activeElement === nameFieldReference.current) {
        return;
      }

      setNameDraft(currentName);
    }, [currentName]);

    // A direct load of the draft URL (reload, share) has no provider draft yet;
    // Stage one so the sidebar row and the canvas agree. Entry only: after a
    // Save clears the draft, the rail already shows the real row, and staging a
    // Fresh draft in the gap before the view route lands would be a ghost.
    useEffect(() => {
      if (isNew) {
        beginPendingCollection();
      }
    }, [beginPendingCollection, isNew]);

    return {
      currentName,
      deleting,
      nameDraft,
      nameError,
      nameFieldRef: nameFieldReference,
      navigate,
      saveError,
      saving,
      setDeleting,
      setNameDraft,
      setNameError,
      setSaveError,
      setSaving,
    };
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
