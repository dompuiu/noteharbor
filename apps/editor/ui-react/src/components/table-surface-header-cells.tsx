import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type TableViewTypes from "../types/table-view";

type TableCellAttributes = (
  column: DomainTypes.TableColumn,
) => TableViewTypes.StickyCellAttributes;

interface TableHeaderContext {
  readonly allVisibleSelected: boolean;
  readonly handleSelectAllClick: (
    event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
  ) => void;
  readonly selectAllRef: LockedReference<LockedHTMLInputElement> | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
}

interface CreateTableHeaderContextOptions {
  readonly allVisibleSelected: boolean;
  readonly selectAllRef: LockedReference<LockedHTMLInputElement> | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
}

const createSelectAllClickHandler = function createSelectAllClickHandler(
    toggleAllVisible: () => void,
  ): (event: LockedReactMouseEvent<LockedHTMLTableCellElement>) => void {
    return function handleSelectAllClick(
      event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
    ) {
      event.stopPropagation();

      if (event.target === event.currentTarget) {
        toggleAllVisible();
      }
    };
  },
  sortAriaValue = function sortAriaValue(
    isSorted: boolean,
    sortDirection: DomainTypes.SortDirection,
  ): "ascending" | "descending" | "none" {
    if (!isSorted) {
      return "none";
    }

    if (sortDirection === "asc") {
      return "ascending";
    }
    return "descending";
  },
  sortButtonClassName = function sortButtonClassName(
    isSorted: boolean,
  ): string {
    if (isSorted) {
      return " sort-button--active";
    }
    return "";
  },
  plainHeaderAriaLabel = function plainHeaderAriaLabel(
    column: DomainTypes.TableColumn,
  ): string | undefined {
    if (column.kind === "actions") {
      return column.label;
    }
    return undefined;
  },
  renderReorderHeaderCell = function renderReorderHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableCellAttributes,
  ): JSX.Element {
    return (
      <th
        key={column.key}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      />
    );
  },
  renderSelectionHeaderCell = function renderSelectionHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableCellAttributes,
    context: TableHeaderContext,
  ): JSX.Element {
    return (
      <th
        key={column.key}
        onClick={context.handleSelectAllClick}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      >
        <input
          aria-label="Select all visible rows"
          checked={context.allVisibleSelected}
          onChange={context.toggleAllVisible}
          ref={(element: LockedHTMLInputElement | null): void => {
            const reference = context.selectAllRef;
            if (typeof reference === "function") {
              reference(element);
            } else if (reference) {
              Reflect.set(reference, "current", element);
            }
          }}
          type="checkbox"
        />
      </th>
    );
  },
  renderPlainHeaderCell = function renderPlainHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableCellAttributes,
  ): JSX.Element {
    const isActions = column.kind === "actions",
      ariaLabel = plainHeaderAriaLabel(column);

    return (
      <th
        aria-label={ariaLabel}
        key={column.key}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      >
        {!isActions && column.label}
      </th>
    );
  },
  SortChevron = function SortChevron(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="sort-chevron"
        focusable="false"
        viewBox="0 0 24 24"
      >
        <path
          d="m6 15 6-6 6 6"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.4"
        />
      </svg>
    );
  },
  renderSortableHeaderCell = function renderSortableHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableCellAttributes,
    context: TableHeaderContext,
  ): JSX.Element {
    const isSorted = context.sortKey === column.key,
      resolvedAriaSort = sortAriaValue(isSorted, context.sortDirection),
      resolvedClassName = sortButtonClassName(isSorted);

    return (
      <th
        aria-sort={resolvedAriaSort}
        key={column.key}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      >
        <button
          className={`sort-button${resolvedClassName}`}
          onClick={() => {
            context.toggleSort(column.key);
          }}
          type="button"
        >
          {column.label}
          {/* Drawn on every sortable header: the stylesheet keeps
            it hidden until hover and lets the sorted column
            keep it visible. */}
          <SortChevron />
        </button>
      </th>
    );
  },
  renderColumnHeaderCell = function renderColumnHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableCellAttributes,
    context: TableHeaderContext,
  ): JSX.Element {
    if (column.kind === "reorder") {
      return renderReorderHeaderCell(column, tableCellAttributes);
    }

    if (column.kind === "selection") {
      return renderSelectionHeaderCell(column, tableCellAttributes, context);
    }

    if (!column.sortable) {
      return renderPlainHeaderCell(column, tableCellAttributes);
    }

    return renderSortableHeaderCell(column, tableCellAttributes, context);
  },
  createTableHeaderContext = function createTableHeaderContext({
    allVisibleSelected,
    selectAllRef,
    sortDirection,
    sortKey,
    toggleAllVisible,
    toggleSort,
  }: CreateTableHeaderContextOptions): TableHeaderContext {
    return {
      allVisibleSelected,
      handleSelectAllClick: createSelectAllClickHandler(toggleAllVisible),
      selectAllRef,
      sortDirection,
      sortKey,
      toggleAllVisible,
      toggleSort,
    };
  },
  tableSurfaceHeaderCellsModule = {
    createTableHeaderContext,
    renderColumnHeaderCell,
  };

export default tableSurfaceHeaderCellsModule;
