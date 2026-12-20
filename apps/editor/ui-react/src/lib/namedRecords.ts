import type { DropPlacement } from "./reorderIds";
import type { ReactNode } from "react";

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface NamedRecord {
  id: number;
  name: string;
  isDefault: boolean;
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface NamedRecordsColumn<T extends NamedRecord> {
  key: string;
  header: ReactNode;
  className?: string;
  render: (record: T) => ReactNode;
}

// Where the cursor has to land once a change has been applied: on a row by
// `id`, back on the Add button, or on the table anchor. A missing row means
// "not yet", so the request survives until it lands.
// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface FocusRequest {
  add?: boolean;
  anchor?: boolean;
  id?: number;
}

// The edge a drag hovers on one record row.
// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface NamedRecordDropTarget {
  recordId: number;
  placement: DropPlacement;
}

// The banknote table's page keys land on the first row of the next screenful.
// A records table is short enough not to need virtualization, so paging is a
// Plain offset of one viewport of rows; this is the fallback when the viewport
// Cannot be measured (notably `jsdom`).
let PAGE_FALLBACK_ROWS = 10,
  DEFAULT_ROW_HEIGHT = 43;

// The index the cursor lands on after moving `offset` places from `focusedId`.
// A cursor that sits nowhere starts at the first row going down, and at the
// Last row going up, so the first press is never a no-op.
const nextFocusIndex = function nextFocusIndex(
    recordIds: number[],
    focusedId: number | undefined,
    offset: number,
  ): number {
    if (recordIds.length === 0) {
      return -1;
    }

    const currentIndex = recordIds.indexOf(focusedId ?? -1);
    let baseIndex;
    if (currentIndex !== -1) {
      baseIndex = currentIndex;
    } else if (offset > 0) {
      baseIndex = -1;
    } else {
      baseIndex = 0;
    }

    return Math.min(Math.max(baseIndex + offset, 0), recordIds.length - 1);
  },
  // PgUp/PgDn move one viewport of rows. The viewport is the scroll region
  // Minus its (sticky) header, measured in rows; when it cannot be measured (a
  // Zero-height box) a fixed page keeps the keys useful.
  pageRowCount = function pageRowCount(wrap: HTMLElement | undefined): number {
    const headerHeight =
        wrap?.querySelector<HTMLElement>("thead")?.offsetHeight ?? 0,
      rowHeight =
        wrap?.querySelector<HTMLElement>("tbody tr.named-record-row")
          ?.offsetHeight || DEFAULT_ROW_HEIGHT,
      viewport = (wrap?.clientHeight ?? 0) - headerHeight;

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
  showsEmptyRow = function showsEmptyRow({
    count,
    isAdding,
    loading,
  }: {
    count: number;
    isAdding: boolean;
    loading: boolean;
  }): boolean {
    return count === 0 && !isAdding && !loading;
  },
  namedRecordsModule = {
    nextFocusIndex,
    pageRowCount,
    placeholderSide,
    showsEmptyRow,
  };

export default namedRecordsModule;
