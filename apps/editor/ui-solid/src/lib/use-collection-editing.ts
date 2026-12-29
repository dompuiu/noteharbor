/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, typescript/prefer-readonly-parameter-types -- Collection editing controller owns draft, focus, rename and delete state for one collection screen. */
import { type Accessor, createEffect, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import type PendingCollection from "./collection-pending-types";
import type UiTypes from "../types/ui";
import collectionDeleteConfirmation from "./collection-actions";
import errorMessage from "./error-message";
import reactiveModule from "./reactive";
import routesModule from "./routes";

interface CollectionEditingOptions {
  readonly beginPendingCollection: () => void;
  readonly collection: Accessor<DomainTypes.Collection | undefined>;
  readonly collectionId: Accessor<number | undefined>;
  readonly collections: Accessor<readonly DomainTypes.Collection[]>;
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly confirmOpen: Accessor<boolean>;
  readonly createCollection: (name?: string) => Promise<DomainTypes.Collection>;
  readonly deleteCollection: (collectionId: number) => Promise<{
    readonly nextCollectionId: number | undefined;
  }>;
  readonly discardPendingCollection: () => boolean;
  readonly editMode: Accessor<boolean>;
  readonly isNew: Accessor<boolean>;
  readonly loadingCollections: Accessor<boolean>;
  readonly navigate: (to: string) => void;
  readonly pendingCollection: Accessor<PendingCollection | undefined>;
  readonly renameCollection: (
    collectionId: number,
    name: string,
  ) => Promise<DomainTypes.Collection>;
  readonly toastHost: UiTypes.ToastHandle | undefined;
  readonly updatePendingCollectionName: (name: string) => void;
}

interface CollectionEditingModel {
  readonly canSaveCollectionEdit: boolean;
  readonly cancelCollectionRename: () => void;
  readonly changeName: (value: string) => void;
  readonly changeRenameDraft: (value: string) => void;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionActionError: string;
  readonly collectionRenameDraft: string;
  readonly collectionRenameErrorId: string;
  readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly commitName: () => void;
  readonly currentName: string;
  readonly deleting: boolean;
  readonly errorText: string;
  readonly handleCancel: () => void;
  readonly handleCollectionRenameKeyDown: (
    event: LockedDOMKeyboardEvent,
  ) => void;
  readonly handleDelete: () => Promise<void>;
  readonly handleDeleteCollectionAction: () => Promise<void>;
  readonly handleNameKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly handleNewCollectionKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly isCollectionEditing: boolean;
  readonly isNew: boolean;
  readonly nameDraft: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly renamingCollection: boolean;
  readonly saving: boolean;
  readonly savingCollectionRename: boolean;
  readonly startCollectionRename: () => void;
  readonly submitCollectionEdit: (event: LockedDOMFormEvent) => void;
  readonly submitCollectionRename: (event: LockedDOMFormEvent) => void;
  readonly submitNewCollection: (event: LockedDOMFormEvent) => void;
}

const { CATALOG_ROUTES } = routesModule,
  { createDomId } = reactiveModule,
  COLLECTION_DRAFT_DISCARDED = "Collection draft discarded.",
  COLLECTION_SAVE_FALLBACK = "Could not save the collection.",
  COLLECTION_RENAME_FALLBACK = "Could not rename the collection.",
  COLLECTION_DELETE_FALLBACK = "Could not delete the collection.",
  COLLECTION_NAME_REQUIRED = "A collection name is required.",
  focusAndSelect = function focusAndSelect(
    field: LockedHTMLInputElement | null,
  ): void {
    if (field === null) {
      return;
    }
    field.focus();
    field.select();
  },
  createNullReference = function createNullReference<
    Value,
  >(): LockedReferenceObject<Value | null> {
    // eslint-disable-next-line unicorn/no-null -- DOM reference uses null until the element mounts.
    return { current: null };
  },
  collectionLandingRoute = function collectionLandingRoute(
    nextCollectionId: number | undefined,
  ): string {
    if (nextCollectionId !== undefined) {
      return CATALOG_ROUTES.collection(nextCollectionId);
    }
    return CATALOG_ROUTES.collections;
  },
  requestedCollectionName = function requestedCollectionName(
    trimmedName: string,
  ): string | undefined {
    if (trimmedName.toLowerCase() === "collection") {
      return undefined;
    }
    return trimmedName;
  },
  useCollectionEditing = function useCollectionEditing(
    options: Readonly<CollectionEditingOptions>,
  ): CollectionEditingModel {
    const isNewRoute = (): boolean => options.isNew(),
      isCollectionEditing = (): boolean => options.editMode() && !isNewRoute(),
      currentName = function currentName(): string {
        if (isNewRoute()) {
          return options.pendingCollection()?.name ?? "Collection";
        }
        if (options.editMode()) {
          return options.collection()?.name ?? "Collection";
        }
        return options.collection()?.name ?? "Notes";
      },
      nameFieldReference = createNullReference<LockedHTMLInputElement>(),
      renameFieldReference = createNullReference<LockedHTMLInputElement>(),
      titleButtonReference = createNullReference<LockedHTMLButtonElement>(),
      renameErrorId = createDomId("collection-rename-error"),
      [nameDraft, setNameDraft] = createSignal(currentName),
      [nameError, setNameError] = createSignal(""),
      [saveError, setSaveError] = createSignal(""),
      [saving, setSaving] = createSignal(false),
      [deleting, setDeleting] = createSignal(false),
      [renamingCollection, setRenamingCollection] = createSignal(false),
      [collectionRenameDraft, setCollectionRenameDraft] = createSignal(""),
      [collectionActionError, setCollectionActionError] = createSignal(""),
      [savingCollectionRename, setSavingCollectionRename] = createSignal(false),
      resetRenameForm = function resetRenameForm(): void {
        setRenamingCollection(false);
        setCollectionRenameDraft("");
        setCollectionActionError("");
      },
      isDirty = function isDirty(): boolean {
        const trimmedDraft = nameDraft().trim(),
          currentCollection = options.collection();
        if (isNewRoute()) {
          return options.editMode() && trimmedDraft !== "";
        }
        if (!options.editMode() || !currentCollection) {
          return false;
        }
        return trimmedDraft !== "" && trimmedDraft !== currentCollection.name;
      },
      errorText = function errorText(): string {
        if (isNewRoute() || isCollectionEditing()) {
          return nameError() || saveError();
        }
        return collectionActionError();
      },
      leaveNewCollectionDraft = function leaveNewCollectionDraft(): void {
        if (options.discardPendingCollection()) {
          options.toastHost?.show(COLLECTION_DRAFT_DISCARDED, "info");
        }
        const latest = options.collections().at(-1);
        options.navigate(collectionLandingRoute(latest?.id));
      },
      handleCancel = function handleCancel(): void {
        if (saving()) {
          return;
        }
        if (isNewRoute()) {
          leaveNewCollectionDraft();
          return;
        }
        const id = options.collectionId();
        if (id !== undefined) {
          options.navigate(CATALOG_ROUTES.collection(id));
        }
      },
      changeName = function changeName(value: string): void {
        setNameDraft(value);
        setNameError("");
        setSaveError("");
        if (isNewRoute()) {
          options.updatePendingCollectionName(value);
        }
      },
      commitName = function commitName(): void {
        if (!options.collection() && !isNewRoute()) {
          return;
        }
        const trimmed = nameDraft().trim();
        if (trimmed === "") {
          setNameError(COLLECTION_NAME_REQUIRED);
          return;
        }
        setNameDraft(trimmed);
        setNameError("");
      },
      handleNameKeyDown = function handleNameKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (event.key === "Enter") {
          event.preventDefault();
          commitName();
          nameFieldReference.current?.blur();
          return;
        }
        if (event.key !== "Escape") {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        handleCancel();
      },
      saveNewCollection = async function saveNewCollection(
        trimmed: string,
      ): Promise<void> {
        const created = await options.createCollection(
          requestedCollectionName(trimmed),
        );
        if (!Number.isInteger(created.id)) {
          setSaveError(COLLECTION_SAVE_FALLBACK);
          return;
        }
        options.navigate(CATALOG_ROUTES.collection(created.id));
      },
      saveEditedCollection = async function saveEditedCollection(
        trimmed: string,
      ): Promise<void> {
        const currentCollection = options.collection(),
          id = options.collectionId();
        if (currentCollection && trimmed !== currentCollection.name) {
          await options.renameCollection(currentCollection.id, trimmed);
        }
        if (id !== undefined) {
          options.navigate(CATALOG_ROUTES.collection(id));
        }
      },
      persistCollectionChange = async function persistCollectionChange(
        trimmed: string,
      ): Promise<void> {
        if (isNewRoute()) {
          await saveNewCollection(trimmed);
          return;
        }
        await saveEditedCollection(trimmed);
      },
      handleSave = async function handleSave(): Promise<void> {
        if (saving() || options.loadingCollections() || options.confirmOpen()) {
          return;
        }
        if (!options.editMode() && !isNewRoute()) {
          return;
        }
        const trimmed = nameDraft().trim();
        if (trimmed === "") {
          setNameError(COLLECTION_NAME_REQUIRED);
          return;
        }
        setSaving(true);
        setSaveError("");
        setNameError("");
        try {
          await persistCollectionChange(trimmed);
        } catch (error: unknown) {
          setSaveError(errorMessage(error) || COLLECTION_SAVE_FALLBACK);
        }
        setSaving(false);
      },
      handleNewCollectionKeyDown = function handleNewCollectionKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          handleCancel();
          return;
        }
        if (event.key !== "Enter") {
          return;
        }
        event.preventDefault();
        void handleSave();
      },
      handleDelete = async function handleDelete(): Promise<void> {
        const currentCollection = options.collection();
        if (
          !currentCollection ||
          deleting() ||
          !(await options.confirm(
            collectionDeleteConfirmation(currentCollection.name),
          ))
        ) {
          return;
        }
        setDeleting(true);
        try {
          const result = await options.deleteCollection(currentCollection.id);
          options.navigate(collectionLandingRoute(result.nextCollectionId));
        } catch (error: unknown) {
          setNameError(errorMessage(error) || COLLECTION_DELETE_FALLBACK);
          setDeleting(false);
        }
      },
      deleteAndNavigate = async function deleteAndNavigate(
        collection: DomainTypes.Collection,
      ): Promise<void> {
        const result = await options.deleteCollection(collection.id);
        options.navigate(collectionLandingRoute(result.nextCollectionId));
      },
      handleDeleteCollectionAction =
        async function handleDeleteCollectionAction(): Promise<void> {
          const currentCollection = options.collection();
          if (!currentCollection) {
            return;
          }
          setCollectionActionError("");
          if (
            !(await options.confirm(
              collectionDeleteConfirmation(currentCollection.name),
            ))
          ) {
            titleButtonReference.current?.focus();
            return;
          }
          try {
            await deleteAndNavigate(currentCollection);
          } catch (error: unknown) {
            setCollectionActionError(
              errorMessage(error) || COLLECTION_DELETE_FALLBACK,
            );
          }
        },
      startCollectionRename = function startCollectionRename(): void {
        const currentCollection = options.collection();
        if (!currentCollection) {
          return;
        }
        setRenamingCollection(true);
        setCollectionRenameDraft(currentCollection.name);
        setCollectionActionError("");
      },
      cancelCollectionRename = function cancelCollectionRename(): void {
        if (savingCollectionRename()) {
          return;
        }
        resetRenameForm();
      },
      changeRenameDraft = function changeRenameDraft(value: string): void {
        setCollectionRenameDraft(value);
        setCollectionActionError("");
      },
      renameCollectionWithDraft = async function renameCollectionWithDraft(
        currentCollection: DomainTypes.Collection,
      ): Promise<void> {
        const trimmed = collectionRenameDraft().trim();
        if (trimmed === "") {
          setCollectionActionError(COLLECTION_NAME_REQUIRED);
          return;
        }
        if (trimmed === currentCollection.name) {
          resetRenameForm();
          return;
        }
        setSavingCollectionRename(true);
        setCollectionActionError("");
        try {
          await options.renameCollection(currentCollection.id, trimmed);
          setRenamingCollection(false);
          setCollectionRenameDraft("");
        } catch (error: unknown) {
          setCollectionActionError(
            errorMessage(error) || COLLECTION_RENAME_FALLBACK,
          );
        }
        setSavingCollectionRename(false);
      },
      submitCollectionRenameAction =
        async function submitCollectionRenameAction(): Promise<void> {
          if (savingCollectionRename()) {
            return;
          }
          const currentCollection = options.collection();
          if (!currentCollection) {
            return;
          }
          await renameCollectionWithDraft(currentCollection);
        },
      handleCollectionRenameKeyDown = function handleCollectionRenameKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          cancelCollectionRename();
          return;
        }
        if (event.key !== "Enter") {
          return;
        }
        event.preventDefault();
        void submitCollectionRenameAction();
      },
      submitCollectionRename = function submitCollectionRename(
        event: LockedDOMFormEvent,
      ): void {
        event.preventDefault();
        void submitCollectionRenameAction();
      },
      submitCollectionEdit = function submitCollectionEdit(
        event: LockedDOMFormEvent,
      ): void {
        event.preventDefault();
        void handleSave();
      },
      submitNewCollection = function submitNewCollection(
        event: LockedDOMFormEvent,
      ): void {
        event.preventDefault();
        void handleSave();
      },
      collectionEditingModel: CollectionEditingModel = {
        get canSaveCollectionEdit(): boolean {
          return isDirty() && !saving() && !options.loadingCollections();
        },
        cancelCollectionRename,
        changeName,
        changeRenameDraft,
        get collection(): DomainTypes.Collection | undefined {
          return options.collection();
        },
        get collectionActionError(): string {
          return collectionActionError();
        },
        get collectionRenameDraft(): string {
          return collectionRenameDraft();
        },
        get collectionRenameErrorId(): string {
          return renameErrorId;
        },
        get collectionRenameFieldRef(): LockedReferenceObject<LockedHTMLInputElement | null> {
          return renameFieldReference;
        },
        get collectionTitleButtonRef(): LockedReferenceObject<LockedHTMLButtonElement | null> {
          return titleButtonReference;
        },
        commitName,
        get currentName(): string {
          return currentName();
        },
        get deleting(): boolean {
          return deleting();
        },
        get errorText(): string {
          return errorText();
        },
        handleCancel,
        handleCollectionRenameKeyDown,
        handleDelete,
        handleDeleteCollectionAction,
        handleNameKeyDown,
        handleNewCollectionKeyDown,
        get isCollectionEditing(): boolean {
          return isCollectionEditing();
        },
        get isNew(): boolean {
          return isNewRoute();
        },
        get nameDraft(): string {
          return nameDraft();
        },
        get nameFieldRef(): LockedReferenceObject<LockedHTMLInputElement | null> {
          return nameFieldReference;
        },
        get renamingCollection(): boolean {
          return renamingCollection();
        },
        get saving(): boolean {
          return saving();
        },
        get savingCollectionRename(): boolean {
          return savingCollectionRename();
        },
        startCollectionRename,
        submitCollectionEdit,
        submitCollectionRename,
        submitNewCollection,
      };
    let previousRenameScope = "",
      hasRenameScope = false,
      wasRenamingCollection = false;

    createEffect(
      () => options.isNew(),
      (isNew) => {
        if (isNew) {
          options.beginPendingCollection();
        }
      },
    );
    createEffect(
      () => currentName(),
      (nextName) => {
        if (document.activeElement === nameFieldReference.current) {
          return;
        }
        setNameDraft(nextName);
      },
    );
    createEffect(
      () => {
        if (!options.editMode()) {
          return "off";
        }
        if (options.isNew()) {
          return "edit:new";
        }
        if (options.collection() === undefined) {
          return "pending";
        }
        return `edit:${String(options.collectionId())}`;
      },
      (key) => {
        if (key === "off" || key === "pending") {
          return;
        }
        focusAndSelect(nameFieldReference.current);
      },
    );
    createEffect(
      () =>
        `${String(options.editMode())}:${String(options.isNew())}:${String(options.collectionId())}`,
      (nextScope) => {
        if (!hasRenameScope) {
          hasRenameScope = true;
          previousRenameScope = nextScope;
          return;
        }
        if (previousRenameScope === nextScope) {
          return;
        }
        previousRenameScope = nextScope;
        resetRenameForm();
      },
    );
    createEffect(
      () => renamingCollection(),
      (isRenaming) => {
        if (isRenaming) {
          focusAndSelect(renameFieldReference.current);
        }
      },
    );
    createEffect(
      () => renamingCollection(),
      (isRenaming) => {
        if (wasRenamingCollection && !isRenaming) {
          titleButtonReference.current?.focus();
        }
        wasRenamingCollection = isRenaming;
      },
    );

    return collectionEditingModel;
  };

export default useCollectionEditing;
