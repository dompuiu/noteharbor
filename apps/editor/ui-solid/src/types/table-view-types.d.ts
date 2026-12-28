import type {
  ScrollToOptions,
  VirtualItem,
  VirtualizerOptions,
} from "@tanstack/virtual-core";
import type DomainTypes from "./domain";

type Accessor<Value> = () => Value;

declare global {
  namespace TableViewTypes {
    type DropPlacement = "before" | "after";

    interface TableRowVirtualizer {
      readonly getTotalSize: () => number;
      readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
      readonly options: Readonly<
        Pick<
          VirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
          "count" | "estimateSize" | "getScrollElement"
        >
      >;
      readonly renderVersion: Accessor<number>;
      readonly scrollToIndex: (
        index: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
      readonly scrollToOffset: (
        toOffset: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
    }

    interface TableFindBarProperties {
      readonly canSearchAll: boolean;
      readonly currentIndex: number;
      readonly filtersActive: boolean;
      readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
      readonly matchCount: number;
      readonly onClose: () => void;
      readonly onQueryChange: (query: string) => void;
      readonly onSearchAll: () => void;
      readonly onStep: (direction: number) => void;
      readonly pending: boolean;
      readonly query: string;
    }

    interface TableFindController {
      readonly barProps: Accessor<TableFindBarProperties>;
      readonly canSearchAll: Accessor<boolean>;
      readonly close: () => void;
      readonly currentIndex: Accessor<number>;
      readonly currentMatchId: Accessor<number | undefined>;
      readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
      readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
      readonly isOpen: Accessor<boolean>;
      readonly marksByNoteId: Accessor<
        Readonly<Map<number, Readonly<Record<string, readonly string[]>>>>
      >;
      readonly matches: Accessor<readonly DomainTypes.Note[]>;
      readonly open: () => void;
      readonly pending: Accessor<boolean>;
      readonly query: Accessor<string>;
      readonly queryActive: Accessor<boolean>;
      readonly searchAll: () => void;
      readonly setQuery: (query: string) => void;
      readonly status: Accessor<string>;
      readonly step: (direction: number) => void;
    }

    interface TableCursor {
      readonly activeNoteId: Accessor<number | undefined>;
      readonly bottomSpacerHeight: Accessor<number>;
      readonly cancelPendingFocus: () => void;
      readonly clearRowCursor: () => void;
      readonly ensureRowVisible: (element: LockedHTMLElement) => void;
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
      readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
      readonly lastActiveNoteIdRef: LockedReferenceObject<number | undefined>;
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
      readonly pinRowToTop: (element: LockedHTMLElement) => void;
      readonly registerRowElement: (
        noteId: number,
        element: LockedHTMLElement | null | undefined,
      ) => void;
      readonly requestFocus: (
        noteId: number | undefined,
        options?: {
          readonly after?: () => void;
          readonly pinToTop?: boolean;
          readonly selector?: string;
        },
      ) => void;
      readonly revealRow: (noteId: number) => void;
      readonly rowElementMapRef: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      >;
      readonly rowVirtualizer: TableRowVirtualizer;
      readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly setActiveNoteId: (
        updater:
          | number
          | undefined
          | ((current: number | undefined) => number | undefined),
      ) => void;
      readonly topSpacerHeight: Accessor<number>;
      readonly virtualRows: Accessor<readonly Readonly<VirtualItem>[]>;
    }

    interface TableColumnPanView {
      readonly columnPanAvailable: boolean;
      readonly scrollHandlers: ColumnPanScrollHandlers;
      readonly syncColumnScroll: (
        scroller: LockedHTMLDivElement | undefined,
      ) => boolean;
    }

    interface TableCursorView {
      readonly activeNoteId: number | undefined;
      readonly bottomSpacerHeight: number;
      readonly focusFirstRow: () => void;
      readonly focusLastRow: () => void;
      readonly pageRows: (direction: number) => number | undefined;
      readonly rowElementMapRef: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      >;
      readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly topSpacerHeight: number;
      readonly virtualRows: readonly { readonly index: number }[];
    }

    interface TableFindView {
      readonly barProps: TableFindBarProperties;
      readonly currentMatchId: number | undefined;
      readonly isOpen: boolean;
      readonly marksByNoteId: {
        readonly get: (
          noteId: number,
        ) => Readonly<Record<string, readonly string[]>> | undefined;
      };
      readonly open: () => void;
    }

    interface NotesTableViewTable {
      readonly columnPan: TableColumnPanView;
      readonly columnWidths: Readonly<Record<string, number>>;
      readonly cursor: TableCursorView;
      readonly find: TableFindView;
      readonly rowModelsByNoteId: {
        readonly get: (noteId: number) => NoteRowModel | undefined;
      };
      readonly setVScrollVisible: (isVisible: boolean) => void;
      readonly tableCellAttributes: (
        column: DomainTypes.TableColumn,
      ) => StickyCellAttributes;
      readonly tableWidth: number | undefined;
      readonly totalColumnCount: number;
      readonly vScrollVisible: boolean;
    }
  }
}
