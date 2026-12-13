import type {
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  RefObject,
} from "react";
import type { Collection } from "../types/domain";

export interface NotesTableProps {
  collection: Collection | null;
  /** Null on the unsaved-collection draft route. */
  collectionId: number | null;
  collections: Collection[];
  collectionsError: string;
  loadingCollections: boolean;
  onNoteCountChange?:
    | ((collectionId: number, count: number) => void)
    | null;
  isNewCollection?: boolean;
  newCollectionName?: string;
  onNewCollectionNameChange?: ((name: string) => void) | null;
  onSaveNewCollection?: (() => void | Promise<void>) | null;
  onCancelNewCollection?: (() => void) | null;
  savingNewCollection?: boolean;
  newCollectionError?: string;
  onRenameCollection?: ((name: string) => void | Promise<void>) | null;
  onDeleteCollection?: (() => void | Promise<void>) | null;
  isCollectionEditing?: boolean;
  collectionEditName?: string;
  onCollectionEditNameChange?: ((name: string) => void) | null;
  onCollectionEditNameBlur?: (() => void) | null;
  onCollectionEditNameKeyDown?:
    | ((event: ReactKeyboardEvent<HTMLInputElement>) => void)
    | null;
  collectionEditFieldRef?: RefObject<HTMLInputElement | null> | null;
  collectionEditError?: string;
  onSaveCollectionEdit?: (() => void | Promise<void>) | null;
  onCancelCollectionEdit?: (() => void) | null;
  onDeleteCollectionEdit?: (() => void) | null;
  savingCollectionEdit?: boolean;
  deletingCollectionEdit?: boolean;
  canSaveCollectionEdit?: boolean;
  collectionEditDialog?: ReactNode;
}
