import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";

interface CollectionOption {
  readonly label: string;
  readonly value: string;
}

interface AllNotesRowsProperties {
  readonly allNotes: readonly DomainTypes.Note[];
  readonly canResetView: boolean;
  readonly collectionCount: number;
  readonly collectionName: string | undefined;
  readonly collectionOptions: readonly CollectionOption[];
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly editorOverlayOpen: boolean;
  readonly hasActiveFilters: boolean;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAddNote: () => void;
  readonly onApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly onClearFilters: () => void;
  readonly onCollectionChange: (value: string) => void;
  readonly onConditionsChange: (
    updater: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly onCopyNote: (note: DomainTypes.Note) => void;
  readonly onDeleteNote: (noteId: number) => void;
  readonly onEditNote: (noteId: number) => void;
  readonly onMoveNote: (noteId: number) => void;
  readonly onOpenNote: (note: DomainTypes.Note) => void;
  readonly onResetView: () => void;
  readonly onSearchAll: () => void;
  readonly onSort: (key: string) => void;
  readonly onToggleColumn: (key: string) => void;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectedCollectionId: number | undefined;
  readonly showToolbar: boolean;
  readonly slideshowActive: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tagNames: readonly string[];
  readonly totalCount: number;
  readonly visibleColumnKeys: readonly string[];
}

interface CollectionCountsScope {
  readonly collections: readonly DomainTypes.Collection[];
  readonly setCollectionNoteCount: (
    collectionId: number,
    noteCount: number,
  ) => void;
}

interface UpdateMovedCollectionCountsOptions {
  readonly destinationCollectionId: number;
  readonly movedCount: number;
  readonly moving: { readonly collectionId: number };
  readonly scope: CollectionCountsScope;
}

interface AllNotesEditTarget {
  readonly collectionId: number;
  readonly id: number;
}

interface AllNotesMoveTarget {
  readonly collectionId: number;
  readonly noteId: number;
}

interface AllNotesSavedSort {
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface ConfirmationController {
  readonly confirm: (
    options: Readonly<UiTypes.ConfirmationOptions>,
  ) => Promise<boolean>;
  readonly isOpen: boolean;
}

interface LocationSnapshot {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

export default interface AllNotesScreenTypes {
  readonly AllNotesEditTarget: AllNotesEditTarget;
  readonly AllNotesMoveTarget: AllNotesMoveTarget;
  readonly AllNotesRowsProperties: AllNotesRowsProperties;
  readonly AllNotesSavedSort: AllNotesSavedSort;
  readonly CollectionCountsScope: CollectionCountsScope;
  readonly CollectionOption: CollectionOption;
  readonly ConfirmationController: ConfirmationController;
  readonly LocationSnapshot: LocationSnapshot;
  readonly UpdateMovedCollectionCountsOptions: UpdateMovedCollectionCountsOptions;
}
