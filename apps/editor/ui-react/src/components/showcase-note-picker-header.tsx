import type { CSSProperties, JSX } from "react";

interface ShowcaseNotePickerHeaderProperties {
  readonly allVisibleSelected: boolean;
  readonly catalogFinder: boolean;
  readonly scrollbarWidth: number;
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectableCount: number;
  readonly singleSelect: boolean;
  readonly sortDirection: "asc" | "desc";
  readonly sortKey: string;
  readonly onToggleSelectAll: () => void;
  readonly onToggleSort: (key: string) => void;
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
  SortChevron = function SortChevron(): JSX.Element {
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
  }: ShowcaseNotePickerHeaderProperties): JSX.Element {
    const sortHeader = function sortHeader(
        key: string,
        label: string,
        elementClass = "",
      ): JSX.Element {
        const isSorted = sortKey === key,
          state = sortState(isSorted, sortDirection),
          title = sortTitle(isSorted, label, sortDirection),
          resolvedClassName = withLeadingSpace(elementClass),
          resolvedAriaLabel = ariaSortSuffix(state),
          resolvedButtonClassName = sortButtonClassName(
            isSorted,
            sortDirection,
          );
        return (
          <div className={`showcase-picker-header-cell${resolvedClassName}`}>
            <button
              aria-label={`Sort by ${label}${resolvedAriaLabel}`}
              className={`showcase-picker-sort-button${resolvedButtonClassName}`}
              onClick={() => {
                onToggleSort(key);
              }}
              title={title}
              type="button"
            >
              {label}
              <SortChevron />
            </button>
          </div>
        );
      },
      headerStyle: CSSProperties & Readonly<Record<string, string>> = {
        "--showcase-picker-scrollbar": `${scrollbarWidth}px`,
      };

    let resolvedClassName4 = "",
      content: JSX.Element = <span aria-hidden="true" />;
    if (catalogFinder) {
      resolvedClassName4 = " showcase-picker-header--catalog";
    }

    if (!singleSelect) {
      content = (
        <input
          aria-label="Select all visible notes"
          checked={allVisibleSelected}
          disabled={!selectableCount}
          onChange={onToggleSelectAll}
          ref={(element: LockedHTMLInputElement | null): void => {
            Reflect.set(selectAllRef, "current", element);
          }}
          type="checkbox"
        />
      );
    }
    return (
      <div
        className={`showcase-picker-header${resolvedClassName4}`}
        style={headerStyle}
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
        {catalogFinder && (
          <div className="showcase-picker-header-cell">Status</div>
        )}
      </div>
    );
  };

export default ShowcaseNotePickerHeader;
