import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import type DomainTypes from "./domain";

// Shared table view contracts live in a global namespace so the type-only
// Table view module can keep its default namespace shape without declaring
// A namespace in an ES module file.
declare global {
  namespace TableViewTypes {
    type DropPlacement = "before" | "after";

    interface TableRowVirtualizer {
      readonly getTotalSize: () => number;
      readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
      readonly options: Readonly<
        Pick<
          ReactVirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
          "count" | "estimateSize" | "getScrollElement"
        >
      >;
      readonly renderVersion: number;
      readonly scrollToIndex: (
        index: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
      readonly scrollToOffset: (
        toOffset: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
    }

    interface TableCursor {
      readonly activeNoteId: number | undefined;
      readonly bottomSpacerHeight: number;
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
        {
          onAfterFocus,
          onBeforeFirst,
        }?: {
          readonly onAfterFocus?: (noteId: number) => void;
          readonly onBeforeFirst?: () => void;
        },
      ) => number | undefined;
      readonly pageRows: (
        direction: number,
        { onAfterFocus }?: { readonly onAfterFocus?: (noteId: number) => void },
      ) => number | undefined;
      readonly pinRowToTop: (element: LockedHTMLElement) => void;
      readonly registerRowElement: (
        noteId: number,
        element: LockedHTMLElement | null | undefined,
      ) => void;
      readonly requestFocus: (
        noteId: number | undefined,
        {
          after,
          pinToTop,
          selector,
        }?: {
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
      readonly topSpacerHeight: number;
      readonly virtualRows: readonly Readonly<VirtualItem>[];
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
      readonly barProps: TableFindBarProperties;
      readonly canSearchAll: boolean;
      readonly close: () => void;
      readonly currentIndex: number;
      readonly currentMatchId: number | undefined;
      readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
      readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
      readonly isOpen: boolean;
      readonly marksByNoteId: Readonly<
        Map<number, Readonly<Record<string, readonly string[]>>>
      >;
      readonly matches: readonly DomainTypes.Note[];
      readonly open: () => void;
      readonly pending: boolean;
      readonly query: string;
      readonly queryActive: boolean;
      readonly searchAll: () => void;
      readonly setQuery: (query: string) => void;
      readonly status: string;
      readonly step: (direction: number) => void;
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
