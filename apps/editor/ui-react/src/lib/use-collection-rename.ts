import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import collectionRenameHelpersModule from "./use-collection-rename-helpers";

interface ConfirmOptions {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface UseCollectionRenameOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number | undefined;
  readonly confirm: (options: ConfirmOptions) => Promise<boolean>;
  readonly isNewCollection: boolean;
  readonly onCancelNewCollection?: () => void;
  readonly onDeleteCollection?: () => void | Promise<void>;
  readonly onRenameCollection?: (name: string) => void | Promise<void>;
  readonly onSaveNewCollection?: () => void | Promise<void>;
}

interface CollectionRenameController {
  readonly cancelCollectionRename: () => void;
  readonly collectionActionError: string;
  readonly collectionNameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionRenameDraft: string;
  readonly collectionRenameErrorId: string;
  readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly handleCollectionRenameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleDeleteCollectionAction: () => Promise<void>;
  readonly handleNewCollectionNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleNewCollectionSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly renamingCollection: boolean;
  readonly savingCollectionRename: boolean;
  readonly setCollectionActionError: Dispatch<SetStateAction<string>>;
  readonly setCollectionRenameDraft: Dispatch<SetStateAction<string>>;
  readonly showingNewCollectionForm: boolean;
  readonly startCollectionRename: () => void;
  readonly submitCollectionRename: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
}

const { useCollectionRenameController } = collectionRenameHelpersModule,
  useCollectionRename = function useCollectionRename(
    options: UseCollectionRenameOptions,
  ): CollectionRenameController {
    return useCollectionRenameController(options);
  };

export default useCollectionRename;
