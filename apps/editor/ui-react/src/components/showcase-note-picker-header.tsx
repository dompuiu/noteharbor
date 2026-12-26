"use no memo";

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

interface PickerSortHeader {
  readonly elementClass: string;
  readonly headerKey: string;
  readonly label: string;
}

interface SortHeaderCellProperties extends PickerSortHeader {
  readonly onToggleSort: (key: string) => void;
  readonly sortDirection: "asc" | "desc";
  readonly sortKey: string;
}

interface SortHeaderDescriptor {
  readonly ariaLabel: string;
  readonly buttonClassName: string;
  readonly cellClassName: string;
  readonly title: string;
}

interface SelectAllCheckboxProperties {
  readonly allVisibleSelected: boolean;
  readonly onToggleSelectAll: () => void;
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectableCount: number;
}

interface PickerProperties {
  readonly properties: ShowcaseNotePickerHeaderProperties;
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
  sortCellClassName = function sortCellClassName(elementClass: string): string {
    return `showcase-picker-header-cell${withLeadingSpace(elementClass)}`;
  },
  sortButtonFullClassName = function sortButtonFullClassName(
    isSorted: boolean,
    sortDirection: "asc" | "desc",
  ): string {
    return `showcase-picker-sort-button${sortButtonClassName(
      isSorted,
      sortDirection,
    )}`;
  },
  sortHeaderDescriptor = function sortHeaderDescriptor({
    elementClass,
    headerKey,
    label,
    sortDirection,
    sortKey,
  }: SortHeaderCellProperties): SortHeaderDescriptor {
    const isSorted = sortKey === headerKey,
      state = sortState(isSorted, sortDirection),
      title = sortTitle(isSorted, label, sortDirection),
      cellClassName = sortCellClassName(elementClass),
      resolvedAriaLabel = ariaSortSuffix(state),
      buttonClassName = sortButtonFullClassName(isSorted, sortDirection);
    return {
      ariaLabel: `Sort by ${label}${resolvedAriaLabel}`,
      buttonClassName,
      cellClassName,
      title,
    };
  },
  sortToggle = function sortToggle(
    onToggleSort: (key: string) => void,
    headerKey: string,
  ): () => void {
    return () => {
      onToggleSort(headerKey);
    };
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
  SortHeaderCell = function SortHeaderCell(
    properties: SortHeaderCellProperties,
  ): JSX.Element {
    const descriptor = sortHeaderDescriptor(properties);
    return (
      <div className={descriptor.cellClassName}>
        <button
          aria-label={descriptor.ariaLabel}
          className={descriptor.buttonClassName}
          onClick={sortToggle(properties.onToggleSort, properties.headerKey)}
          title={descriptor.title}
          type="button"
        >
          {properties.label}
          <SortChevron />
        </button>
      </div>
    );
  },
  PICKER_SORT_HEADERS: readonly PickerSortHeader[] = [
    { elementClass: "", headerKey: "denomination", label: "Note" },
    { elementClass: "", headerKey: "catalog_number", label: "Catalog" },
    {
      elementClass: "showcase-picker-header-grading",
      headerKey: "grade",
      label: "Grading",
    },
    {
      elementClass: "showcase-picker-header-collection",
      headerKey: "collection_name",
      label: "Collection",
    },
  ],
  sortHeaderProperties = function sortHeaderProperties(
    properties: ShowcaseNotePickerHeaderProperties,
    header: PickerSortHeader,
  ): SortHeaderCellProperties {
    return {
      elementClass: header.elementClass,
      headerKey: header.headerKey,
      label: header.label,
      onToggleSort: properties.onToggleSort,
      sortDirection: properties.sortDirection,
      sortKey: properties.sortKey,
    };
  },
  PickerSortCells = function PickerSortCells({
    properties,
  }: PickerProperties): JSX.Element {
    return (
      <>
        {PICKER_SORT_HEADERS.map((header) => {
          const returnValue = (
            <SortHeaderCell
              {...sortHeaderProperties(properties, header)}
              key={header.headerKey}
            />
          );
          return returnValue;
        })}
      </>
    );
  },
  createInputReferenceSetter = function createInputReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): (element: LockedHTMLInputElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  SelectAllCheckbox = function SelectAllCheckbox({
    allVisibleSelected,
    onToggleSelectAll,
    selectAllRef,
    selectableCount,
  }: SelectAllCheckboxProperties): JSX.Element {
    return (
      <input
        aria-label="Select all visible notes"
        checked={allVisibleSelected}
        disabled={!selectableCount}
        onChange={onToggleSelectAll}
        ref={createInputReferenceSetter(selectAllRef)}
        type="checkbox"
      />
    );
  },
  PickerSelectAll = function PickerSelectAll({
    properties,
  }: PickerProperties): JSX.Element {
    if (properties.singleSelect) {
      return <span aria-hidden="true" />;
    }
    return (
      <SelectAllCheckbox
        allVisibleSelected={properties.allVisibleSelected}
        onToggleSelectAll={properties.onToggleSelectAll}
        selectAllRef={properties.selectAllRef}
        selectableCount={properties.selectableCount}
      />
    );
  },
  headerElementClass = function headerElementClass(
    isCatalogFinder: boolean,
  ): string {
    if (isCatalogFinder) {
      return "showcase-picker-header showcase-picker-header--catalog";
    }
    return "showcase-picker-header";
  },
  headerStyle = function headerStyle(
    scrollbarWidth: number,
  ): CSSProperties & Readonly<Record<string, string>> {
    return {
      "--showcase-picker-scrollbar": `${scrollbarWidth}px`,
    };
  },
  ShowcaseNotePickerHeader = function ShowcaseNotePickerHeader(
    properties: ShowcaseNotePickerHeaderProperties,
  ): JSX.Element {
    return (
      <div
        className={headerElementClass(properties.catalogFinder)}
        style={headerStyle(properties.scrollbarWidth)}
      >
        <div className="showcase-picker-header-cell">
          <PickerSelectAll properties={properties} />
        </div>
        <span aria-hidden="true" />
        <PickerSortCells properties={properties} />
        {properties.catalogFinder && (
          <div className="showcase-picker-header-cell">Status</div>
        )}
      </div>
    );
  };

export default ShowcaseNotePickerHeader;
