import type { CardFilter, MeterAria } from "../lib/showcaseScreen";
import type { CatalogCounts } from "../lib/showcaseTree";
import ShowcaseLayoutControl from "./ShowcaseLayoutControl";
import ShowcasePhotoSizeControl from "./ShowcasePhotoSizeControl";
import showcaseScreenModule from "../lib/showcaseScreen";

let { CARD_FILTERS } = showcaseScreenModule;

interface ShowcaseFilterRailProps {
  cardFilter: CardFilter;
  catalogLayout: string;
  levelTotals: CatalogCounts;
  meterAria: MeterAria;
  ownedPercent: number;
  photoSize: string;
  slideshowReady: boolean;
  slideshowTitle: string;
  onChangeCardFilter: (filter: CardFilter) => void;
  onChangeCatalogLayout: (value: string) => void;
  onChangePhotoSize: (value: string) => void;
  onFocusFirstCard: () => void;
  onOpenPresentation: () => void;
}

// The view rail belongs to every Showcase: the card filter chips, the one
// Ownership reading for the level, and the layout, photo size and slideshow
// Controls.
const ShowcaseFilterRail = function ShowcaseFilterRail({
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
}: ShowcaseFilterRailProps) {
  return (
    <div className="showcase-filter-bar">
      <div
        aria-label="Card filters"
        className="showcase-filter-chips"
        role="group"
      >
        {CARD_FILTERS.map((filter) => {
          let count;
          if (filter.value === "all") {
            count = levelTotals.total;
          } else {
            count = levelTotals[filter.value];
          }

          return (
            <button
              aria-label={`${filter.label} (${count})`}
              aria-pressed={cardFilter === filter.value}
              className="showcase-filter-chip"
              data-showcase-filter={filter.value}
              key={filter.value}
              onClick={() => onChangeCardFilter(filter.value)}
              type="button"
            >
              <span>{filter.label}</span>
              <span className="showcase-filter-count">{count}</span>
            </button>
          );
        })}
      </div>
      {/* The one ownership reading for the level: the chips carry the state
          counts, so the rail adds the owned share and the meter's fill. The
          words come before the bar, so the reading needs no hover and no
          legend. The meter keeps its slot on an empty level so the trailing
          controls never move. */}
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
        {Boolean(levelTotals.complete) && (
          <span className="showcase-complete-chip">
            <span aria-hidden="true" className="showcase-complete-mark">
              ✓
            </span>
            Complete
          </span>
        )}
      </span>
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
