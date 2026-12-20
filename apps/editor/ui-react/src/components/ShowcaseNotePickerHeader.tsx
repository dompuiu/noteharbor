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
    const isSorted = sortKey === key,
      state = !isSorted
        ? ""
        : sortDirection === "asc"
          ? "ascending"
          : "descending",
      title = !isSorted
        ? `Sort by ${label}`
        : sortDirection === "asc"
          ? `Sorted by ${label} ascending. Click for descending.`
          : `Sorted by ${label} descending. Click for the default order.`;

    return (
      <div
        className={`showcase-picker-header-cell${className ? ` ${className}` : ""}`}
      >
        <button
          aria-label={`Sort by ${label}${state ? `, ${state}` : ""}`}
          className={`showcase-picker-sort-button${isSorted ? " showcase-picker-sort-button--active" : ""}${isSorted && sortDirection === "desc" ? " showcase-picker-sort-button--desc" : ""}`}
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

  return (
    <div
      className={`showcase-picker-header${catalogFinder ? " showcase-picker-header--catalog" : ""}`}
      style={
        {
          "--showcase-picker-scrollbar": `${scrollbarWidth}px`,
        } as CSSProperties
      }
    >
      <div className="showcase-picker-header-cell">
        {singleSelect ? (
          <span aria-hidden="true" />
        ) : (
          <input
            aria-label="Select all visible notes"
            checked={allVisibleSelected}
            disabled={!selectableCount}
            onChange={onToggleSelectAll}
            ref={selectAllRef}
            type="checkbox"
          />
        )}
      </div>
      <span aria-hidden="true" />
      {sortHeader("denomination", "Note")}
      {sortHeader("catalog_number", "Catalog")}
      {sortHeader("grade", "Grading", "showcase-picker-header-grading")}
      {sortHeader(
        "collection_name",
        "Collection",
        "showcase-picker-header-collection",
      )}
      {catalogFinder ? (
        <div className="showcase-picker-header-cell">Status</div>
      ) : null}
    </div>
  );
};
