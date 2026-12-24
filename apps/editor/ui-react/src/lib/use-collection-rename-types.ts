import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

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

export default interface CollectionRenameTypes {
  readonly CollectionRenameFormState: CollectionRenameFormState;
  readonly CollectionRenameOptions: CollectionRenameOptions;
  readonly ConfirmOptions: ConfirmOptions;
}
