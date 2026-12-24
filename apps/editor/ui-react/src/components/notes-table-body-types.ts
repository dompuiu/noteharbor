import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface TableModel {
  readonly allVisibleSelected: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly findStatus: LockedReactNode;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
    readonly reset: () => void;
  } | null>;
  readonly focusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly footerHint: LockedReactNode;
  readonly footerStatus: LockedReactNode;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly loading: boolean;
  readonly onCloseShortcuts: () => void;
  readonly onConditionsChange: (next: TableViewTypes.ConditionsUpdater) => void;
  readonly onDragOver: (event: LockedReactDragEvent<LockedHTMLElement>) => void;
  readonly onResetView: () => void;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number | undefined,
    placement: "before" | "after",
  ) => void | Promise<void>;
  readonly onToggleColumn: (key: string) => void;
  readonly railStart: LockedReactNode;
  readonly reorderAnnouncement: string;
  readonly reorderRail: boolean;
  readonly rows: readonly DomainTypes.Note[];
  readonly rowsCount: number;
  readonly rowsPending: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectedIdSet: Readonly<Set<number>>;
  readonly shellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly showShortcutsHelp: boolean;
  readonly sortDirection: "asc" | "desc";
  readonly sortKey: string | undefined;
  readonly table: TableViewTypes.NotesTableViewTable;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

interface NotesTableBodyPage {
  readonly cardBody: LockedReactNode;
  readonly cardClassName: string;
  readonly canResetView: boolean;
  readonly emptyContent: LockedReactNode;
  readonly isEmptyView: boolean;
  readonly resolvedBulkBar: LockedReactNode;
  readonly resolvedFooterSummary: string;
  readonly sortLabel: string;
  readonly sortWord: string;
  readonly tagNames: readonly string[];
}

export default interface NotesTableBodyTypes {
  readonly NotesTableBodyPage: NotesTableBodyPage;
  readonly TableModel: TableModel;
}
