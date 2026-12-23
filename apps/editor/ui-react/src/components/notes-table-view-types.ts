import type { ComponentRef, DragEventHandler } from "react";
import type DomainTypes from "../types/domain";
import type TableFilterBar from "./table-filter-bar";
import type TableViewTypes from "../types/table-view";

type NotesTableViewTable = TableViewTypes.NotesTableViewTable;

interface TableSurfaceView {
  readonly allVisibleSelected: boolean;
  readonly ariaBusy: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly loading: boolean;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly reorderRail: boolean;
  readonly selectAllRef?: LockedReference<LockedHTMLInputElement>;
  readonly selectedIdSet: { readonly has: (noteId: number) => boolean };
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
}

interface FilterBarController {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly defaultField?: DomainTypes.FilterField;
  readonly hasRows?: boolean;
  readonly onConditionsChange: (
    updater: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly onFirstRow?: () => void;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly tagNames: readonly string[];
}

interface ChipLayoutData {
  readonly chipLayout: {
    readonly availableWidth: number | undefined;
    readonly ownLine: boolean;
  };
  readonly chipUnits: readonly {
    readonly condition: DomainTypes.FilterCondition;
    readonly field: DomainTypes.FilterField;
    readonly groupIndex: number;
    readonly index: number;
    readonly label: string;
  }[];
}

interface TableViewExtras extends ChipLayoutData {
  readonly compactRail: boolean;
  readonly railChrome: boolean;
}

interface NotesTableViewProperties {
  readonly ariaLabel?: string;
  readonly body?: LockedReactNode;
  readonly bulkBar?: LockedReactNode;
  readonly canResetView?: boolean;
  readonly cardClassName?: string;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly emptyContent: LockedReactNode;
  readonly emptyView?: boolean;
  readonly filterBar: FilterBarController;
  readonly filterBarRef?: LockedReference<ComponentRef<typeof TableFilterBar>>;
  readonly focusAnchorRef?: LockedReference<LockedHTMLElement>;
  readonly footerAnnouncer?: LockedReactNode;
  readonly footerHint?: LockedReactNode;
  readonly footerStatus?: LockedReactNode;
  readonly footerSummary?: LockedReactNode;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly onCloseShortcuts: () => void;
  readonly onDragOver?: DragEventHandler<LockedHTMLDivElement>;
  readonly onResetView?: () => void;
  readonly onToggleColumn: (key: string) => void;
  readonly railStart?: LockedReactNode;
  readonly resetTitle?: string;
  readonly rows: readonly DomainTypes.Note[];
  readonly shellRef?: LockedReference<LockedHTMLDivElement>;
  readonly showShortcutsHelp?: boolean;
  readonly showToolbar?: boolean;
  readonly showToolbarShortcuts?: boolean;
  readonly surface: TableSurfaceView;
  readonly table: LockNode<NotesTableViewTable>;
  readonly visibleColumnKeys: readonly string[];
}

export default interface NotesTableViewTypes {
  readonly chipLayoutData: ChipLayoutData;
  readonly notesTableViewProperties: NotesTableViewProperties;
  readonly notesTableViewTable: NotesTableViewTable;
  readonly tableViewExtras: TableViewExtras;
}
