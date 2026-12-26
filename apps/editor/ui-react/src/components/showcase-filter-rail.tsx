"use no memo";

import showcaseScreenModule, {
  type CardFilter,
  type MeterAria,
} from "../lib/showcase-screen";
import type { CatalogCounts } from "../lib/showcase-tree";
import type { JSX } from "react";
import ShowcaseLayoutControl from "./showcase-layout-control";
import ShowcasePhotoSizeControl from "./showcase-photo-size-control";

interface ShowcaseFilterRailProperties {
  readonly cardFilter: CardFilter;
  readonly catalogLayout: string;
  readonly levelTotals: CatalogCounts;
  readonly meterAria: MeterAria;
  readonly ownedPercent: number;
  readonly photoSize: string;
  readonly slideshowReady: boolean;
  readonly slideshowTitle: string;
  readonly onChangeCardFilter: (filter: CardFilter) => void;
  readonly onChangeCatalogLayout: (value: string) => void;
  readonly onChangePhotoSize: (value: string) => void;
  readonly onFocusFirstCard: () => void;
  readonly onOpenPresentation: () => void;
}

interface ShowcaseFilterChipProperties {
  readonly active: boolean;
  readonly count: number;
  readonly filter: { readonly label: string; readonly value: CardFilter };
  readonly onChange: (filter: CardFilter) => void;
}

interface ShowcaseOwnershipProgressProperties {
  readonly levelTotals: CatalogCounts;
  readonly meterAria: MeterAria;
  readonly ownedPercent: number;
}

interface OwnershipProgressMeterProperties {
  readonly meterAria: MeterAria;
  readonly ownedPercent: number;
  readonly progressTitle: string;
}

const { CARD_FILTERS } = showcaseScreenModule,
  createFilterChipHandler = function createFilterChipHandler(
    filter: CardFilter,
    onChange: (filter: CardFilter) => void,
  ): () => void {
    return function handleFilterChip(): void {
      onChange(filter);
    };
  },
  ShowcaseFilterChip = function ShowcaseFilterChip(
    properties: ShowcaseFilterChipProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={`${properties.filter.label} (${properties.count})`}
        aria-pressed={properties.active}
        className="showcase-filter-chip"
        data-showcase-filter={properties.filter.value}
        onClick={createFilterChipHandler(
          properties.filter.value,
          properties.onChange,
        )}
        type="button"
      >
        <span>{properties.filter.label}</span>
        <span className="showcase-filter-count">{properties.count}</span>
      </button>
    );
  },
  OwnershipCompleteChip = function OwnershipCompleteChip(): JSX.Element {
    return (
      <span className="showcase-complete-chip">
        <span aria-hidden="true" className="showcase-complete-mark">
          ✓
        </span>
        Complete
      </span>
    );
  },
  OwnershipProgressMeter = function OwnershipProgressMeter(
    properties: OwnershipProgressMeterProperties,
  ): JSX.Element {
    return (
      <span
        {...properties.meterAria}
        className="showcase-progress"
        title={properties.progressTitle}
      >
        <span
          className="showcase-progress-fill"
          style={{ width: `${properties.ownedPercent}%` }}
        />
      </span>
    );
  },
  ShowcaseOwnershipProgress = function ShowcaseOwnershipProgress(
    properties: ShowcaseOwnershipProgressProperties,
  ): JSX.Element {
    const ownedLabel = `${properties.levelTotals.owned} of ${properties.levelTotals.total} owned`;
    return (
      <span className="showcase-filter-progress">
        <span className="showcase-progress-label">{ownedLabel}</span>
        <OwnershipProgressMeter
          meterAria={properties.meterAria}
          ownedPercent={properties.ownedPercent}
          progressTitle={ownedLabel}
        />
        <span aria-hidden="true" className="showcase-progress-pct">
          {`${properties.ownedPercent}%`}
        </span>
        {properties.levelTotals.complete && <OwnershipCompleteChip />}
      </span>
    );
  },
  resolveFilterCount = function resolveFilterCount(
    levelTotals: CatalogCounts,
    filterValue: CardFilter,
  ): number {
    if (filterValue === "all") {
      return levelTotals.total;
    }
    return levelTotals[filterValue];
  },
  renderFilterChip = function renderFilterChip(
    properties: ShowcaseFilterRailProperties,
    filter: ShowcaseFilterChipProperties["filter"],
  ): JSX.Element {
    return (
      <ShowcaseFilterChip
        active={properties.cardFilter === filter.value}
        count={resolveFilterCount(properties.levelTotals, filter.value)}
        filter={filter}
        key={filter.value}
        onChange={properties.onChangeCardFilter}
      />
    );
  },
  FilterChipGroup = function FilterChipGroup(
    properties: ShowcaseFilterRailProperties,
  ): JSX.Element {
    return (
      <div
        aria-label="Card filters"
        className="showcase-filter-chips"
        role="group"
      >
        {CARD_FILTERS.map((filter) => renderFilterChip(properties, filter))}
      </div>
    );
  },
  SlideshowButton = function SlideshowButton(
    properties: ShowcaseFilterRailProperties,
  ): JSX.Element {
    return (
      <button
        className="button"
        disabled={!properties.slideshowReady}
        onClick={properties.onOpenPresentation}
        title={properties.slideshowTitle}
        type="button"
      >
        Slideshow
      </button>
    );
  },
  FilterRailActions = function FilterRailActions(
    properties: ShowcaseFilterRailProperties,
  ): JSX.Element {
    return (
      <div className="showcase-filter-actions">
        <ShowcaseLayoutControl
          onArrowDown={properties.onFocusFirstCard}
          onChange={properties.onChangeCatalogLayout}
          value={properties.catalogLayout}
        />
        <ShowcasePhotoSizeControl
          onArrowDown={properties.onFocusFirstCard}
          onChange={properties.onChangePhotoSize}
          value={properties.photoSize}
        />
        <SlideshowButton {...properties} />
      </div>
    );
  },
  // The view rail belongs to every Showcase: the card filter chips, the one
  // Ownership reading for the level, and the layout, photo size and slideshow
  // Controls.
  ShowcaseFilterRail = function ShowcaseFilterRail(
    properties: ShowcaseFilterRailProperties,
  ): JSX.Element {
    return (
      <div className="showcase-filter-bar">
        <FilterChipGroup {...properties} />
        <ShowcaseOwnershipProgress
          levelTotals={properties.levelTotals}
          meterAria={properties.meterAria}
          ownedPercent={properties.ownedPercent}
        />
        <FilterRailActions {...properties} />
      </div>
    );
  };

export default ShowcaseFilterRail;
