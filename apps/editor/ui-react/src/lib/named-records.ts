import type { DropPlacement } from "./reorder-ids";

interface NamedRecord {
  readonly id: number;
  readonly name: string;
  readonly isDefault: boolean;
}

interface NamedRecordsColumn<T extends NamedRecord> {
  readonly key: string;
  readonly header: LockedReactNode;
  readonly elementClass?: string;
  readonly render: (record: T) => LockedReactNode;
}

// Where the cursor has to land once a change has been applied: on a row by
// `id`, back on the Add button, or on the table anchor. A missing row means
// "not yet", so the request survives until it lands.
interface FocusRequest {
  readonly add?: boolean;
  readonly anchor?: boolean;
  readonly id?: number;
}

// The edge a drag hovers on one record row.
interface NamedRecordDropTarget {
  readonly recordId: number;
  readonly placement: DropPlacement;
}

// The banknote table's page keys land on the first row of the next screenful.
// A records table is short enough not to need virtualization, so paging is a
// Plain offset of one viewport of rows; this is the fallback when the viewport
// Cannot be measured (notably `jsdom`).
const PAGE_FALLBACK_ROWS = 10,
  DEFAULT_ROW_HEIGHT = 43,
  // The index the cursor lands on after moving `offset` places from `focusedId`.
  // A cursor that sits nowhere starts at the first row going down, and at the
  // Last row going up, so the first press is never a no-op.
  nextFocusIndex = function nextFocusIndex(
    recordIds: readonly number[],
    focusedId: number | undefined,
    offset: number,
  ): number {
    if (recordIds.length === 0) {
      return -1;
    }

    const currentIndex = recordIds.indexOf(focusedId ?? -1);
    let baseIndex = 0;
    if (currentIndex !== -1) {
      baseIndex = currentIndex;
    } else if (offset > 0) {
      baseIndex = -1;
    }

    return Math.min(Math.max(baseIndex + offset, 0), recordIds.length - 1);
  },
  // PgUp/PgDn move one viewport of rows. The viewport is the scroll region
  // Minus its (sticky) header, measured in rows; when it cannot be measured (a
  // Zero-height box) a fixed page keeps the keys useful.
  pageRowCount = function pageRowCount(wrap?: LockedHTMLElement): number {
    const headerHeight =
        wrap?.querySelector<HTMLElement>("thead")?.offsetHeight ?? 0,
      measuredRowHeight = wrap?.querySelector<HTMLElement>(
        ":scope tbody tr.named-record-row",
      )?.offsetHeight,
      viewport = (wrap?.clientHeight ?? 0) - headerHeight;
    let rowHeight = DEFAULT_ROW_HEIGHT;
    if (measuredRowHeight !== undefined && measuredRowHeight !== 0) {
      rowHeight = measuredRowHeight;
    }

    if (viewport > 0) {
      return Math.max(1, Math.floor(viewport / rowHeight));
    }
    return PAGE_FALLBACK_ROWS;
  },
  // Which side of a row shows the drop line, or undefined when no drag hovers it.
  placeholderSide = function placeholderSide(
    dropTarget: NamedRecordDropTarget | undefined,
    recordId: number,
  ): DropPlacement | undefined {
    if (dropTarget?.recordId === recordId) {
      return dropTarget.placement;
    }
    return undefined;
  },
  // The table shows its empty line only when it has nothing to show at all: not
  // Loading, not adding, and no records.
  doesShowEmptyRow = function doesShowEmptyRow({
    count,
    isAdding,
    loading,
  }: {
    readonly count: number;
    readonly isAdding: boolean;
    readonly loading: boolean;
  }): boolean {
    return count === 0 && !isAdding && !loading;
  },
  namedRecordsModule = {
    nextFocusIndex,
    pageRowCount,
    placeholderSide,
    showsEmptyRow: doesShowEmptyRow,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  FocusRequest,
  NamedRecord,
  NamedRecordDropTarget,
  NamedRecordsColumn,
};

export default namedRecordsModule;
