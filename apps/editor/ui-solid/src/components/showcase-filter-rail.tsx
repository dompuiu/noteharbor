/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Showcase filter rail keeps the filter chips, ownership reading, and view controls together. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import ariaBoolean from "../lib/aria";
import showcaseScreenModule, {
  type CardFilter,
  type MeterAria,
} from "../lib/showcase-screen";
/* jscpd:ignore-start */
import type { CatalogCounts } from "../lib/showcase-tree";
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
/* jscpd:ignore-end */

interface FilterChipGroupProperties {
  readonly cardFilter: CardFilter;
  readonly levelTotals: CatalogCounts;
  readonly onChangeCardFilter: (filter: CardFilter) => void;
}

interface FilterRailActionsProperties {
  readonly catalogLayout: string;
  readonly onChangeCatalogLayout: (value: string) => void;
  readonly onChangePhotoSize: (value: string) => void;
  readonly onFocusFirstCard: () => void;
  readonly onOpenPresentation: () => void;
  readonly photoSize: string;
  readonly slideshowReady: boolean;
  readonly slideshowTitle: string;
}

const { CARD_FILTERS } = showcaseScreenModule,
  ShowcaseFilterChipSolid = function ShowcaseFilterChipSolid(
    properties: ShowcaseFilterChipProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={`${properties.filter.label} (${properties.count})`}
        aria-pressed={ariaBoolean(properties.active)}
        class="showcase-filter-chip"
        data-showcase-filter={properties.filter.value}
        onClick={(): void => {
          properties.onChange(properties.filter.value);
        }}
        type="button"
      >
        <span>{properties.filter.label}</span>
        <span class="showcase-filter-count">{properties.count}</span>
      </button>
    );
  },
  OwnershipCompleteChipSolid =
    function OwnershipCompleteChipSolid(): JSX.Element {
      return (
        <span class="showcase-complete-chip">
          <span aria-hidden="true" class="showcase-complete-mark">
            ✓
          </span>
          Complete
        </span>
      );
    },
  OwnershipProgressMeterSolid = function OwnershipProgressMeterSolid(
    properties: OwnershipProgressMeterProperties,
  ): JSX.Element {
    return (
      <span
        {...properties.meterAria}
        class="showcase-progress"
        title={properties.progressTitle}
      >
        <span
          class="showcase-progress-fill"
          style={{ width: `${properties.ownedPercent}%` }}
        />
      </span>
    );
  },
  ShowcaseOwnershipProgressSolid = function ShowcaseOwnershipProgressSolid(
    properties: ShowcaseOwnershipProgressProperties,
  ): JSX.Element {
    const ownedLabelSolid = (): string =>
      `${properties.levelTotals.owned} of ${properties.levelTotals.total} owned`;
    return (
      <span class="showcase-filter-progress">
        <span class="showcase-progress-label">{ownedLabelSolid()}</span>
        <OwnershipProgressMeterSolid
          meterAria={properties.meterAria}
          ownedPercent={properties.ownedPercent}
          progressTitle={ownedLabelSolid()}
        />
        <span aria-hidden="true" class="showcase-progress-pct">
          {`${properties.ownedPercent}%`}
        </span>
        <Show when={properties.levelTotals.complete}>
          <OwnershipCompleteChipSolid />
        </Show>
      </span>
    );
  },
  resolveFilterCountSolid = function resolveFilterCountSolid(
    levelTotals: CatalogCounts,
    filterValue: CardFilter,
  ): number {
    if (filterValue === "all") {
      return levelTotals.total;
    }
    return levelTotals[filterValue];
  },
  FilterChipGroupSolid = function FilterChipGroupSolid(
    properties: FilterChipGroupProperties,
  ): JSX.Element {
    return (
      <div aria-label="Card filters" class="showcase-filter-chips" role="group">
        <For each={CARD_FILTERS}>
          {(filter) => {
            return (
              <ShowcaseFilterChipSolid
                active={properties.cardFilter === filter.value}
                count={resolveFilterCountSolid(
                  properties.levelTotals,
                  filter.value,
                )}
                filter={filter}
                onChange={properties.onChangeCardFilter}
              />
            );
          }}
        </For>
      </div>
    );
  },
  SlideshowButtonSolid = function SlideshowButtonSolid(
    properties: Pick<
      FilterRailActionsProperties,
      "onOpenPresentation" | "slideshowReady" | "slideshowTitle"
    >,
  ): JSX.Element {
    return (
      <button
        class="button"
        disabled={!properties.slideshowReady}
        onClick={(): void => {
          properties.onOpenPresentation();
        }}
        title={properties.slideshowTitle}
        type="button"
      >
        Slideshow
      </button>
    );
  },
  FilterRailActionsSolid = function FilterRailActionsSolid(
    properties: FilterRailActionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-filter-actions">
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
        <SlideshowButtonSolid
          onOpenPresentation={properties.onOpenPresentation}
          slideshowReady={properties.slideshowReady}
          slideshowTitle={properties.slideshowTitle}
        />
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
      <div class="showcase-filter-bar">
        <FilterChipGroupSolid
          cardFilter={properties.cardFilter}
          levelTotals={properties.levelTotals}
          onChangeCardFilter={properties.onChangeCardFilter}
        />
        <ShowcaseOwnershipProgressSolid
          levelTotals={properties.levelTotals}
          meterAria={properties.meterAria}
          ownedPercent={properties.ownedPercent}
        />
        <FilterRailActionsSolid
          catalogLayout={properties.catalogLayout}
          onChangeCatalogLayout={properties.onChangeCatalogLayout}
          onChangePhotoSize={properties.onChangePhotoSize}
          onFocusFirstCard={properties.onFocusFirstCard}
          onOpenPresentation={properties.onOpenPresentation}
          photoSize={properties.photoSize}
          slideshowReady={properties.slideshowReady}
          slideshowTitle={properties.slideshowTitle}
        />
      </div>
    );
  };

export default ShowcaseFilterRail;
