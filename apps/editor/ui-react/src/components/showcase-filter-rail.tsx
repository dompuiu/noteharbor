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

// The view rail belongs to every Showcase: the card filter chips, the one
// Ownership reading for the level, and the layout, photo size and slideshow
// Controls.
const { CARD_FILTERS } = showcaseScreenModule,
  ShowcaseFilterChip = function ShowcaseFilterChip({
    active,
    count,
    filter,
    onChange,
  }: {
    readonly active: boolean;
    readonly count: number;
    readonly filter: { readonly label: string; readonly value: CardFilter };
    readonly onChange: (filter: CardFilter) => void;
  }): JSX.Element {
    return (
      <button
        aria-label={`${filter.label} (${count})`}
        aria-pressed={active}
        className="showcase-filter-chip"
        data-showcase-filter={filter.value}
        onClick={() => {
          onChange(filter.value);
        }}
        type="button"
      >
        <span>{filter.label}</span>
        <span className="showcase-filter-count">{count}</span>
      </button>
    );
  },
  ShowcaseOwnershipProgress = function ShowcaseOwnershipProgress({
    levelTotals,
    meterAria,
    ownedPercent,
  }: {
    readonly levelTotals: CatalogCounts;
    readonly meterAria: MeterAria;
    readonly ownedPercent: number;
  }): JSX.Element {
    return (
      <span className="showcase-filter-progress">
        <span className="showcase-progress-label">
          {`${levelTotals.owned} of ${levelTotals.total} owned`}
        </span>
        <span
          {...meterAria}
          className="showcase-progress"
          title={`${levelTotals.owned} of ${levelTotals.total} owned`}
        >
          <span
            className="showcase-progress-fill"
            style={{ width: `${ownedPercent}%` }}
          />
        </span>
        <span aria-hidden="true" className="showcase-progress-pct">
          {`${ownedPercent}%`}
        </span>
        {levelTotals.complete && (
          <span className="showcase-complete-chip">
            <span aria-hidden="true" className="showcase-complete-mark">
              ✓
            </span>
            Complete
          </span>
        )}
      </span>
    );
  },
  ShowcaseFilterRail = function ShowcaseFilterRail({
    cardFilter,
    catalogLayout,
    levelTotals,
    meterAria,
    ownedPercent,
    photoSize,
    slideshowReady,
    slideshowTitle,
    onChangeCardFilter,
    onChangeCatalogLayout,
    onChangePhotoSize,
    onFocusFirstCard,
    onOpenPresentation,
  }: ShowcaseFilterRailProperties): JSX.Element {
    return (
      <div className="showcase-filter-bar">
        <div
          aria-label="Card filters"
          className="showcase-filter-chips"
          role="group"
        >
          {CARD_FILTERS.map((filter) => {
            let count = levelTotals.total;
            if (filter.value !== "all") {
              count = levelTotals[filter.value];
            }

            return (
              <ShowcaseFilterChip
                active={cardFilter === filter.value}
                count={count}
                filter={filter}
                key={filter.value}
                onChange={onChangeCardFilter}
              />
            );
          })}
        </div>
        {/* The one ownership reading for the level: the chips carry the state
          counts, so the rail adds the owned share and the meter's fill. The
          words come before the bar, so the reading needs no hover and no
          legend. The meter keeps its slot on an empty level so the trailing
          controls never move. */}
        <ShowcaseOwnershipProgress
          levelTotals={levelTotals}
          meterAria={meterAria}
          ownedPercent={ownedPercent}
        />
        <div className="showcase-filter-actions">
          <ShowcaseLayoutControl
            onArrowDown={onFocusFirstCard}
            onChange={onChangeCatalogLayout}
            value={catalogLayout}
          />
          <ShowcasePhotoSizeControl
            onArrowDown={onFocusFirstCard}
            onChange={onChangePhotoSize}
            value={photoSize}
          />
          <button
            className="button"
            disabled={!slideshowReady}
            onClick={onOpenPresentation}
            title={slideshowTitle}
            type="button"
          >
            Slideshow
          </button>
        </div>
      </div>
    );
  };

export default ShowcaseFilterRail;
