import type DomainTypes from "../types/domain";

interface CollectionOption {
  readonly label: string;
  readonly value: string;
}

interface TableCursor {
  readonly activeNoteId: number | undefined;
  readonly cancelPendingFocus: () => void;
  readonly clearRowCursor: () => void;
  readonly focusFirstRow: () => void;
  readonly focusLastRow: () => void;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    options?: {
      readonly after?: () => void;
      readonly pinToTop?: boolean;
      readonly selector?: string;
    },
  ) => void;
  readonly lastActiveNoteIdRef: { readonly current: number | undefined };
  readonly markActiveNote: (noteId: number) => void;
  readonly moveRowFocus: (
    offset: number,
    options?: {
      readonly onAfterFocus?: (noteId: number) => void;
      readonly onBeforeFirst?: () => void;
    },
  ) => number | undefined;
  readonly pageRows: (
    direction: number,
    options?: { readonly onAfterFocus?: (noteId: number) => void },
  ) => number | undefined;
  readonly registerRowElement: (
    noteId: number,
    element: LockedHTMLElement | null | undefined,
  ) => void;
}

interface TableColumnPan {
  readonly panColumnsBy: (delta: number) => boolean;
}

interface FilterBarHandle {
  readonly focus: () => void;
  readonly reset: () => void;
}

interface TableFind {
  readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
  readonly status: string;
}

interface AllNotesKeyContext {
  readonly columnPan: TableColumnPan;
  readonly cursor: TableCursor;
  readonly filterBarRef: LockedReferenceObject<FilterBarHandle | null>;
  readonly find: TableFind;
  readonly hasActiveFilters: boolean;
  readonly onClearFilters: () => void;
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  readonly showShortcutsHelp: boolean;
  readonly slideshowActive: boolean;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

type ConditionsUpdater =
  | readonly DomainTypes.FilterCondition[]
  | ((
      current: readonly DomainTypes.FilterCondition[],
    ) => readonly DomainTypes.FilterCondition[]);

interface AllNotesTableProperties {
  readonly allNotes: readonly DomainTypes.Note[];
  readonly canResetView: boolean;
  readonly collectionCount: number;
  readonly collectionOptions: readonly CollectionOption[];
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly emptyContent: LockedReactNode;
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
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly onOpenNote: (note: DomainTypes.Note) => void;
  readonly onResetView: () => void;
  readonly onSearchAll: () => void;
  readonly onSort: (key: string) => void;
  readonly onToggleColumn: (key: string) => void;
  readonly paintedConditions?: readonly DomainTypes.FilterCondition[];
  readonly rowsPending?: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectedCollectionId: number | undefined;
  readonly showToolbar?: boolean;
  readonly slideshowActive: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tagNames: readonly string[];
  readonly totalCount: number;
  readonly visibleColumnKeys: readonly string[];
}

export default interface AllNotesTableTypes {
  readonly AllNotesKeyContext: AllNotesKeyContext;
  readonly AllNotesTableProperties: AllNotesTableProperties;
  readonly CollectionOption: CollectionOption;
  readonly ConditionsUpdater: ConditionsUpdater;
  readonly FilterBarHandle: FilterBarHandle;
  readonly TableColumnPan: TableColumnPan;
  readonly TableCursor: TableCursor;
  readonly TableFind: TableFind;
}
