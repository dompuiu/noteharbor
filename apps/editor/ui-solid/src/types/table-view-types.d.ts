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

    interface TableRowFocusOptions {
      readonly after?: () => void;
      readonly pinToTop?: boolean;
      readonly selector?: string;
    }

    interface TableCursor {
      readonly rowVirtualizer: TableRowVirtualizer;
      readonly rowElementMapRef: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      >;
      readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
      readonly lastActiveNoteIdRef: LockedReferenceObject<number | undefined>;
      readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly activeNoteId: Accessor<number | undefined>;
      readonly topSpacerHeight: Accessor<number>;
      readonly bottomSpacerHeight: Accessor<number>;
      readonly virtualRows: Accessor<readonly Readonly<VirtualItem>[]>;
      readonly cancelPendingFocus: () => void;
      readonly clearRowCursor: () => void;
      readonly ensureRowVisible: (element: LockedHTMLElement) => void;
      readonly focusFirstRow: () => void;
      readonly focusLastRow: () => void;
      readonly focusRowByNoteId: (
        noteId: number | undefined,
        options?: TableRowFocusOptions,
      ) => void;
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
        options?: TableRowFocusOptions,
      ) => void;
      readonly revealRow: (noteId: number) => void;
      readonly setActiveNoteId: (
        updater:
          | number
          | undefined
          | ((current: number | undefined) => number | undefined),
      ) => void;
    }

    interface TableColumnPanView {
      readonly syncColumnScroll: (
        scroller: LockedHTMLDivElement | undefined,
      ) => boolean;
      readonly scrollHandlers: ColumnPanScrollHandlers;
      readonly columnPanAvailable: boolean;
    }

    interface TableCursorView {
      readonly virtualRows: readonly { readonly index: number }[];
      readonly topSpacerHeight: number;
      readonly bottomSpacerHeight: number;
      readonly activeNoteId: number | undefined;
      readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly rowElementMapRef: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      >;
      readonly pageRows: (direction: number) => number | undefined;
      readonly focusLastRow: () => void;
      readonly focusFirstRow: () => void;
    }

    interface TableFindView {
      readonly open: () => void;
      readonly marksByNoteId: {
        readonly get: (
          noteId: number,
        ) => Readonly<Record<string, readonly string[]>> | undefined;
      };
      readonly isOpen: boolean;
      readonly currentMatchId: number | undefined;
      readonly barProps: TableFindBarProperties;
    }

    interface NotesTableViewTable {
      readonly vScrollVisible: boolean;
      readonly totalColumnCount: number;
      readonly tableWidth: number | undefined;
      readonly tableCellAttributes: (
        column: DomainTypes.TableColumn,
      ) => StickyCellAttributes;
      readonly setVScrollVisible: (isVisible: boolean) => void;
      readonly rowModelsByNoteId: {
        readonly get: (noteId: number) => NoteRowModel | undefined;
      };
      readonly find: TableFindView;
      readonly cursor: TableCursorView;
      readonly columnWidths: Readonly<Record<string, number>>;
      readonly columnPan: TableColumnPanView;
    }
  }
}
