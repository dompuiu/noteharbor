import type { CSSProperties, RefObject } from "react";

interface ShowcaseNotePickerHeaderProps {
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
export const ShowcaseNotePickerHeader = function ShowcaseNotePickerHeader({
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
}: ShowcaseNotePickerHeaderProps) {
  const sortHeader = function sortHeader(
    key: string,
    label: string,
    className = "",
  ) {
    const isSorted = sortKey === key;
    let state,
      title,
      resolvedClassName,
      resolvedAriaLabel,
      resolvedClassName2,
      resolvedClassName3;
    if (!isSorted) {
      state = "";
    } else {
      if (sortDirection === "asc") {
        state = "ascending";
      } else {
        state = "descending";
      }
    }

    if (!isSorted) {
      title = `Sort by ${label}`;
    } else {
      if (sortDirection === "asc") {
        title = `Sorted by ${label} ascending. Click for descending.`;
      } else {
        title = `Sorted by ${label} descending. Click for the default order.`;
      }
    }

    if (className) {
      resolvedClassName = ` ${className}`;
    } else {
      resolvedClassName = "";
    }

    if (state) {
      resolvedAriaLabel = `, ${state}`;
    } else {
      resolvedAriaLabel = "";
    }

    if (isSorted) {
      resolvedClassName2 = " showcase-picker-sort-button--active";
    } else {
      resolvedClassName2 = "";
    }

    if (isSorted && sortDirection === "desc") {
      resolvedClassName3 = " showcase-picker-sort-button--desc";
    } else {
      resolvedClassName3 = "";
    }
    return (
      <div className={`showcase-picker-header-cell${resolvedClassName}`}>
        <button
          aria-label={`Sort by ${label}${resolvedAriaLabel}`}
          className={`showcase-picker-sort-button${resolvedClassName2}${resolvedClassName3}`}
          onClick={() => onToggleSort(key)}
          title={title}
          type="button"
        >
          {label}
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
