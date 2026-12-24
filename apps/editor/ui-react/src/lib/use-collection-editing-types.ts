import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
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

interface CollectionEditingController {
  readonly changeName: (value: string) => void;
  readonly changeNewCollectionName: (value: string) => void;
  readonly commitName: () => void;
  readonly deleting: boolean;
  readonly dirty: boolean;
  readonly handleCancel: () => void;
  readonly handleDelete: () => Promise<void>;
  readonly handleInlineDelete: () => Promise<void>;
  readonly handleInlineRename: (name: string) => Promise<void>;
  readonly handleNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleSave: () => Promise<void>;
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly saveError: string;
  readonly saving: boolean;
}

export default interface CollectionEditingTypes {
  readonly CollectionEditingCancelActions: CollectionEditingCancelActions;
  readonly CollectionEditingController: CollectionEditingController;
  readonly CollectionEditingFields: CollectionEditingFields;
  readonly CollectionEditingNameActions: CollectionEditingNameActions;
  readonly CollectionEditingOptions: CollectionEditingOptions;
  readonly CollectionEditingPersistenceActions: CollectionEditingPersistenceActions;
  readonly CollectionEditingStateSlice: CollectionEditingStateSlice;
}
