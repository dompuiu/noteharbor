import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import collectionEditingHelpersModule from "./use-collection-editing-helpers";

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

const { useCollectionEditingController } = collectionEditingHelpersModule,
  useCollectionEditing = function useCollectionEditing(
    options: UseCollectionEditingOptions,
  ): CollectionEditingController {
    return useCollectionEditingController(options);
  };

export default useCollectionEditing;
