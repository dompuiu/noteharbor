import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import type { VirtualItem } from "@tanstack/react-virtual";
import domTypeGuards from "./dom-guards";
import tableCursorHelpersModule from "./table-cursor-helpers";
import useVirtualizer from "./use-virtualizer";

interface PendingFocus {
  readonly after?: () => void;
  readonly noteId: number;
  readonly pinToTop: boolean;
  readonly selector: string | undefined;
}

interface TableCursorReferences {
  readonly focusedRowIdReference: LockedReferenceObject<number | undefined>;
  readonly lastActiveNoteIdReference: LockedReferenceObject<number | undefined>;
  readonly pendingFocusReference: LockedReferenceObject<
    PendingFocus | undefined
  >;
  readonly rowElementMapReference: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface TableCursorSelection {
  readonly activeNoteId: number | undefined;
  readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
}

interface TableVirtualizerOptions {
  readonly overscan: number;
  readonly rowHeight: number;
  readonly rows: readonly DomainTypes.Note[];
  readonly scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>;
}

type RowVirtualizer = LockNode<
  ReturnType<typeof useVirtualizer<HTMLDivElement, HTMLTableRowElement>>
>;

interface TableCursorWindow {
  readonly bottomSpacerHeight: number;
  readonly rowVirtualizer: RowVirtualizer;
  readonly topSpacerHeight: number;
  readonly virtualRows: readonly Readonly<VirtualItem>[];
}

const { DEFAULT_ROW_HEIGHT, resolveBottomSpacerHeight } =
    tableCursorHelpersModule,
  useTableCursorReferences =
    function useTableCursorReferences(): TableCursorReferences {
      const focusedRowIdReference = useRef<number | undefined>(undefined),
        lastActiveNoteIdReference = useRef<number | undefined>(undefined),
        pendingFocusReference = useRef<PendingFocus | undefined>(undefined),
        rowElementMapReference = useRef<Map<number, LockedHTMLElement>>(
          new Map(),
        ),
        scrollReference = useRef<HTMLDivElement | null>(null);
      return {
        focusedRowIdReference,
        lastActiveNoteIdReference,
        pendingFocusReference,
        rowElementMapReference,
        scrollReference,
      };
    },
  useTableCursorSelection =
    function useTableCursorSelection(): TableCursorSelection {
      const [activeNoteId, setActiveNoteId] = useState<number | undefined>();
      return { activeNoteId, setActiveNoteId };
    },
  // Rows are one line and never wrap, so their height is fixed. Without
  // Dynamic measurement the offsets are pure arithmetic, which lets the
  // Virtualizer skip the synchronous render on every scroll tick.
  resolveScrollElement = function resolveScrollElement(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): HTMLDivElement | null {
    const element = scrollReference.current;
    if (element === null) {
      return element;
    }
    {
      const htmlElement = domTypeGuards.requireHTMLElement(element);
      if (htmlElement instanceof HTMLDivElement) {
        return htmlElement;
      }
    }
    throw new TypeError("Expected a div scroll element");
  },
  useRowVirtualizer = function useRowVirtualizer({
    overscan,
    rowHeight,
    rows,
    scrollReference,
  }: Readonly<TableVirtualizerOptions>): RowVirtualizer {
    return useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
      count: rows.length,
      estimateSize: () => rowHeight,
      getScrollElement: () => resolveScrollElement(scrollReference),
      overscan,
      useFlushSync: false,
    });
  },
  useTableCursorWindow = function useTableCursorWindow(
    options: Readonly<TableVirtualizerOptions>,
  ): TableCursorWindow {
    const rowVirtualizer = useRowVirtualizer(options),
      virtualRows = rowVirtualizer.getVirtualItems(),
      topSpacerHeight = virtualRows[0]?.start ?? 0,
      lastVirtualRow = virtualRows.at(-1),
      bottomSpacerHeight = resolveBottomSpacerHeight(
        lastVirtualRow,
        rowVirtualizer,
      );
    return {
      bottomSpacerHeight,
      rowVirtualizer,
      topSpacerHeight,
      virtualRows,
    };
  },
  tableCursorRuntime = {
    DEFAULT_ROW_HEIGHT,
    useTableCursorReferences,
    useTableCursorSelection,
    useTableCursorWindow,
  };

export default tableCursorRuntime;
