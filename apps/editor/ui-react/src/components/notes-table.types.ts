import type {
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  RefObject,
} from "react";
import type DomainTypes from "../types/domain";

export default interface NotesTableProperties {
  collection: DomainTypes.Collection | undefined;
  /** Null on the unsaved-collection draft route. */
  collectionId: number | undefined;
  collections: DomainTypes.Collection[];
  collectionsError: string;
  loadingCollections: boolean;
  onNoteCountChange?: (collectionId: number, count: number) => void;
  isNewCollection?: boolean;
  draftCollectionName?: string;
  onNewCollectionNameChange?: (name: string) => void;
  onSaveNewCollection?: () => void | Promise<void>;
  onCancelNewCollection?: () => void;
  savingNewCollection?: boolean;
  draftCollectionError?: string;
  onRenameCollection?: (name: string) => void | Promise<void>;
  onDeleteCollection?: () => void | Promise<void>;
  isCollectionEditing?: boolean;
  collectionEditName?: string;
  onCollectionEditNameChange?: (name: string) => void;
  onCollectionEditNameBlur?: () => void;
  onCollectionEditNameKeyDown?: (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => void;
  collectionEditFieldRef?: RefObject<HTMLInputElement | null>;
  collectionEditError?: string;
  onSaveCollectionEdit?: () => void | Promise<void>;
  onCancelCollectionEdit?: () => void;
  onDeleteCollectionEdit?: () => void;
  savingCollectionEdit?: boolean;
  deletingCollectionEdit?: boolean;
  canSaveCollectionEdit?: boolean;
  collectionEditDialog?: ReactNode;
}
