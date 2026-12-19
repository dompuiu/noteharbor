import type { ReactNode } from "react";
import type { DropPlacement } from "./reorderIds";

export interface NamedRecord {
  id: number;
  name: string;
  isDefault: boolean;
}

export interface NamedRecordsColumn<T extends NamedRecord> {
  key: string;
  header: ReactNode;
  className?: string;
  render: (record: T) => ReactNode;
}

// Where the cursor has to land once a change has been applied: on a row by id,
// back on the Add button, or on the table anchor. A missing row means "not
// yet", so the request survives until it lands.
export interface FocusRequest {
  add?: boolean;
  anchor?: boolean;
  id?: number | null;
}

// The edge a drag hovers on one record row.
export interface NamedRecordDropTarget {
  recordId: number;
  placement: DropPlacement;
}

// The banknote table's page keys land on the first row of the next screenful.
// A records table is short enough not to need virtualization, so paging is a
// plain offset of one viewport of rows; this is the fallback when the viewport
// cannot be measured (notably jsdom).
const PAGE_FALLBACK_ROWS = 10;
const DEFAULT_ROW_HEIGHT = 43;

// The index the cursor lands on after moving `offset` places from `focusedId`.
// A cursor that sits nowhere starts at the first row going down, and at the
// last row going up, so the first press is never a no-op.
export function nextFocusIndex(
  recordIds: number[],
  focusedId: number | null,
  offset: number,
): number {
  if (recordIds.length === 0) {
    return -1;
  }

  const currentIndex = recordIds.indexOf(focusedId ?? -1);
  const baseIndex = currentIndex !== -1 ? currentIndex : offset > 0 ? -1 : 0;
  const nextIndex = Math.min(
    Math.max(baseIndex + offset, 0),
    recordIds.length - 1,
  );

  return nextIndex;
}

// PgUp/PgDn move one viewport of rows. The viewport is the scroll region
// minus its (sticky) header, measured in rows; when it cannot be measured (a
// zero-height box) a fixed page keeps the keys useful.
export function pageRowCount(wrap: HTMLElement | null): number {
  const headerHeight =
    wrap?.querySelector<HTMLElement>("thead")?.offsetHeight ?? 0;
  const rowHeight =
    wrap?.querySelector<HTMLElement>("tbody tr.named-record-row")
      ?.offsetHeight || DEFAULT_ROW_HEIGHT;
  const viewport = (wrap?.clientHeight ?? 0) - headerHeight;

  return viewport > 0
    ? Math.max(1, Math.floor(viewport / rowHeight))
    : PAGE_FALLBACK_ROWS;
}

// Which side of a row shows the drop line, or null when no drag hovers it.
export function placeholderSide(
  dropTarget: NamedRecordDropTarget | null,
  recordId: number,
): DropPlacement | null {
  return dropTarget?.recordId === recordId ? dropTarget.placement : null;
}

// The table shows its empty line only when it has nothing to show at all: not
// loading, not adding, and no records.
export function showsEmptyRow({
  count,
  isAdding,
  loading,
}: {
  count: number;
  isAdding: boolean;
  loading: boolean;
}): boolean {
  return count === 0 && !isAdding && !loading;
}
