import type DomainTypes from "../types/domain";

export default interface NotesTableProperties {
  readonly collection: DomainTypes.Collection | undefined;
  /** Null on the unsaved-collection draft route. */
  readonly collectionId: number | undefined;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadingCollections: boolean;
  readonly onNoteCountChange?: (collectionId: number, count: number) => void;
  readonly isNewCollection?: boolean;
  readonly draftCollectionName?: string;
  readonly onNewCollectionNameChange?: (name: string) => void;
  readonly onSaveNewCollection?: () => void | Promise<void>;
  readonly onCancelNewCollection?: () => void;
  readonly savingNewCollection?: boolean;
  readonly draftCollectionError?: string;
  readonly onRenameCollection?: (name: string) => void | Promise<void>;
  readonly onDeleteCollection?: () => void | Promise<void>;
  readonly isCollectionEditing?: boolean;
  readonly collectionEditName?: string;
  readonly onCollectionEditNameChange?: (name: string) => void;
  readonly onCollectionEditNameBlur?: () => void;
  readonly onCollectionEditNameKeyDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly collectionEditFieldRef?: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionEditError?: string;
  readonly onSaveCollectionEdit?: () => void | Promise<void>;
  readonly onCancelCollectionEdit?: () => void;
  readonly onDeleteCollectionEdit?: () => void;
  readonly savingCollectionEdit?: boolean;
  readonly deletingCollectionEdit?: boolean;
  readonly canSaveCollectionEdit?: boolean;
  readonly collectionEditDialog?: LockedReactNode;
}
