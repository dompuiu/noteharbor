import type { CSSProperties, RefObject } from "react";

interface ShowcaseNotePickerHeaderProperties {
  allVisibleSelected: boolean;
  catalogFinder: boolean;
  scrollbarWidth: number;
  selectAllRef: RefObject<HTMLInputElement | null>;
  selectableCount: number;
  singleSelect: boolean;
  sortDirection: "asc" | "desc";
  sortKey: string;
  onToggleSelectAll: () => void;
  onToggleSort: (key: string) => void;
}

// The picker's visual table header. The accessible name carries the sort
// State, because the header is not a real table with aria-sort.
const withLeadingSpace = function withLeadingSpace(value: string): string {
    if (value) {
      return ` ${value}`;
    }
    return "";
  },
  ariaSortSuffix = function ariaSortSuffix(state: string): string {
    if (state) {
      return `, ${state}`;
    }
    return "";
  },
  sortState = function sortState(
    isSorted: boolean,
    sortDirection: "asc" | "desc",
  ): string {
    if (!isSorted) {
      return "";
    }
    if (sortDirection === "asc") {
      return "ascending";
    }
    return "descending";
  },
  sortTitle = function sortTitle(
    isSorted: boolean,
    label: string,
    sortDirection: "asc" | "desc",
  ): string {
    if (!isSorted) {
      return `Sort by ${label}`;
    }
    if (sortDirection === "asc") {
      return `Sorted by ${label} ascending. Click for descending.`;
    }
    return `Sorted by ${label} descending. Click for the default order.`;
  },
  sortButtonClassName = function sortButtonClassName(
    isSorted: boolean,
    sortDirection: "asc" | "desc",
  ): string {
    if (!isSorted) {
      return "";
    }
    if (sortDirection === "desc") {
      return " showcase-picker-sort-button--active showcase-picker-sort-button--desc";
    }
    return " showcase-picker-sort-button--active";
  },
  SortChevron = function SortChevron() {
    return (
      <svg
        aria-hidden="true"
        className="showcase-picker-sort-chevron"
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
  ShowcaseNotePickerHeader = function ShowcaseNotePickerHeader({
    allVisibleSelected,
    catalogFinder,
    scrollbarWidth,
    selectAllRef,
    selectableCount,
    singleSelect,
    sortDirection,
    sortKey,
    onToggleSelectAll,
    onToggleSort,
  }: ShowcaseNotePickerHeaderProperties) {
    const sortHeader = function sortHeader(
      key: string,
      label: string,
      elementClass = "",
    ) {
      const isSorted = sortKey === key,
        state = sortState(isSorted, sortDirection),
        title = sortTitle(isSorted, label, sortDirection),
        resolvedClassName = withLeadingSpace(elementClass),
        resolvedAriaLabel = ariaSortSuffix(state),
        resolvedButtonClassName = sortButtonClassName(isSorted, sortDirection);
      return (
        <div className={`showcase-picker-header-cell${resolvedClassName}`}>
          <button
            aria-label={`Sort by ${label}${resolvedAriaLabel}`}
            className={`showcase-picker-sort-button${resolvedButtonClassName}`}
            onClick={() => onToggleSort(key)}
            title={title}
            type="button"
          >
            {label}
            <SortChevron />
          </button>
        </div>
      );
    };

    let resolvedClassName4, content;
    if (catalogFinder) {
      resolvedClassName4 = " showcase-picker-header--catalog";
    } else {
      resolvedClassName4 = "";
    }

    if (singleSelect) {
      content = <span aria-hidden="true" />;
    } else {
      content = (
        <input
          aria-label="Select all visible notes"
          checked={allVisibleSelected}
          disabled={!selectableCount}
          onChange={onToggleSelectAll}
          ref={selectAllRef}
          type="checkbox"
        />
      );
    }
    return (
      <div
        className={`showcase-picker-header${resolvedClassName4}`}
        style={
          {
            "--showcase-picker-scrollbar": `${scrollbarWidth}px`,
          } as CSSProperties
        }
      >
        <div className="showcase-picker-header-cell">{content}</div>
        <span aria-hidden="true" />
        {sortHeader("denomination", "Note")}
        {sortHeader("catalog_number", "Catalog")}
        {sortHeader("grade", "Grading", "showcase-picker-header-grading")}
        {sortHeader(
          "collection_name",
          "Collection",
          "showcase-picker-header-collection",
        )}
        {Boolean(catalogFinder) && (
          <div className="showcase-picker-header-cell">Status</div>
        )}
      </div>
    );
  };

export default ShowcaseNotePickerHeader;
