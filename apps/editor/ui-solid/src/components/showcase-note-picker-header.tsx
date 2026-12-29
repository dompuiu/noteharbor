/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- Picker header renders the select-all cell, sortable column headers and optional catalog status column. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For, Show, createMemo } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";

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
const withLeadingSpaceSolid = function withLeadingSpaceSolid(
    /* jscpd:ignore-end */
    value: string,
  ): string {
    if (value) {
      return ` ${value}`;
    }
    return "";
  },
  ariaSortSuffixSolid = function ariaSortSuffixSolid(state: string): string {
    if (state) {
      return `, ${state}`;
    }
    return "";
  },
  sortStateSolid = function sortStateSolid(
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
  sortTitleSolid = function sortTitleSolid(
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
  sortButtonClassNameSolid = function sortButtonClassNameSolid(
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
  sortCellClassNameSolid = function sortCellClassNameSolid(
    elementClass: string,
  ): string {
    return `showcase-picker-header-cell${withLeadingSpaceSolid(elementClass)}`;
  },
  sortButtonFullClassNameSolid = function sortButtonFullClassNameSolid(
    isSorted: boolean,
    sortDirection: "asc" | "desc",
  ): string {
    return `showcase-picker-sort-button${sortButtonClassNameSolid(
      isSorted,
      sortDirection,
    )}`;
  },
  sortHeaderDescriptorSolid = function sortHeaderDescriptorSolid(
    properties: SortHeaderCellProperties,
  ): SortHeaderDescriptor {
    const isSorted = properties.sortKey === properties.headerKey,
      state = sortStateSolid(isSorted, properties.sortDirection),
      title = sortTitleSolid(
        isSorted,
        properties.label,
        properties.sortDirection,
      ),
      cellClassName = sortCellClassNameSolid(properties.elementClass),
      resolvedAriaLabel = ariaSortSuffixSolid(state),
      buttonClassName = sortButtonFullClassNameSolid(
        isSorted,
        properties.sortDirection,
      );
    return {
      ariaLabel: `Sort by ${properties.label}${resolvedAriaLabel}`,
      buttonClassName,
      cellClassName,
      title,
    };
  },
  SortChevron = function SortChevron(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="showcase-picker-sort-chevron"
        {...{ focusable: "false" }}
        viewBox="0 0 24 24"
      >
        <path
          d="m6 15 6-6 6 6"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2.4"
        />
      </svg>
    );
  },
  SortHeaderCell = function SortHeaderCell(
    properties: SortHeaderCellProperties,
  ): JSX.Element {
    const descriptor = createMemo((): SortHeaderDescriptor =>
      sortHeaderDescriptorSolid(properties),
    );
    return (
      <div class={descriptor().cellClassName}>
        <button
          aria-label={descriptor().ariaLabel}
          class={descriptor().buttonClassName}
          onClick={(): void => {
            properties.onToggleSort(properties.headerKey);
          }}
          /* jscpd:ignore-start */
          title={descriptor().title}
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
  /* jscpd:ignore-end */
  PickerSortCells = function PickerSortCells(
    properties: PickerProperties,
  ): JSX.Element {
    return (
      <For each={PICKER_SORT_HEADERS} keyed={(header) => header.headerKey}>
        {(header) => (
          <SortHeaderCell
            elementClass={header().elementClass}
            headerKey={header().headerKey}
            label={header().label}
            onToggleSort={properties.properties.onToggleSort}
            sortDirection={properties.properties.sortDirection}
            sortKey={properties.properties.sortKey}
          />
        )}
      </For>
    );
  },
  SelectAllCheckbox = function SelectAllCheckbox(
    properties: SelectAllCheckboxProperties,
  ): JSX.Element {
    return (
      <input
        aria-label="Select all visible notes"
        checked={properties.allVisibleSelected}
        disabled={!properties.selectableCount}
        onChange={(): void => {
          properties.onToggleSelectAll();
        }}
        ref={(element: LockedHTMLInputElement | null): void => {
          properties.selectAllRef.current = element;
        }}
        type="checkbox"
      />
    );
  },
  PickerSelectAll = function PickerSelectAll(
    properties: PickerProperties,
  ): JSX.Element {
    return (
      <Show
        when={!properties.properties.singleSelect}
        fallback={<span aria-hidden="true" />}
      >
        <SelectAllCheckbox
          allVisibleSelected={properties.properties.allVisibleSelected}
          onToggleSelectAll={properties.properties.onToggleSelectAll}
          selectAllRef={properties.properties.selectAllRef}
          selectableCount={properties.properties.selectableCount}
        />
      </Show>
    );
  },
  headerElementClassSolid = function headerElementClassSolid(
    isCatalogFinder: boolean,
  ): string {
    if (isCatalogFinder) {
      return "showcase-picker-header showcase-picker-header--catalog";
    }
    return "showcase-picker-header";
  },
  headerStyleSolid = function headerStyleSolid(
    scrollbarWidth: number,
  ): JSX.CSSProperties {
    return {
      "--showcase-picker-scrollbar": `${scrollbarWidth}px`,
    };
  },
  ShowcaseNotePickerHeader = function ShowcaseNotePickerHeader(
    properties: ShowcaseNotePickerHeaderProperties,
  ): JSX.Element {
    return (
      <div
        class={headerElementClassSolid(properties.catalogFinder)}
        style={headerStyleSolid(properties.scrollbarWidth)}
      >
        <div class="showcase-picker-header-cell">
          <PickerSelectAll properties={properties} />
        </div>
        <span aria-hidden="true" />
        <PickerSortCells properties={properties} />
        <Show when={properties.catalogFinder}>
          <div class="showcase-picker-header-cell">Status</div>
        </Show>
      </div>
    );
  };

export default ShowcaseNotePickerHeader;
