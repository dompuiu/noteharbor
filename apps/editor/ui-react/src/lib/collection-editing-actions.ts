import COLLECTION_DRAFT_DISCARDED from "./draft-messages";
import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import errorsModule from "./errors";
import routesModule from "./routes";
import type { useNavigate } from "react-router-dom";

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

interface ValidatedCollectionNameOptions {
  readonly nameDraft: string;
  readonly setNameError: (message: string) => void;
}

interface BeginCollectionSaveOptions {
  readonly setNameError: (message: string) => void;
  readonly setSaveError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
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
  collectionEditingActionsModule = {
    collectionLandingRoute,
    commitCollectionName,
    leaveDraftCollection,
    requireCollection,
    saveCollection,
  };

export default collectionEditingActionsModule;
