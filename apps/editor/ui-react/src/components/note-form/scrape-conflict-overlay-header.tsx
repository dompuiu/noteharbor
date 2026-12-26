"use no memo";

import type { JSX } from "react";
import type { NoteScrapeController } from "../../lib/use-note-scrape";

interface ScrapeControllerProperties {
  readonly scrape: NoteScrapeController;
}

interface CountTextProperties {
  readonly count: number;
}

interface HeaderButtonProperties {
  readonly label: string;
  readonly onClick: () => void;
}

const ScrapeConflictCountText = function ScrapeConflictCountText(
    properties: CountTextProperties,
  ): JSX.Element {
    return (
      <p>
        {properties.count} conflicting field
        {properties.count !== 1 && "s"} need a decision.
      </p>
    );
  },
  ScrapeConflictFilledText = function ScrapeConflictFilledText(
    properties: CountTextProperties,
  ): JSX.Element {
    let filledSuffix = "s were";
    if (properties.count === 1) {
      filledSuffix = " was";
    }
    return (
      <p className="muted">
        {properties.count} empty field
        {filledSuffix} filled automatically.
      </p>
    );
  },
  ScrapeConflictHeaderCopy = function ScrapeConflictHeaderCopy(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <div>
        <p className="eyebrow">Scrape review</p>
        <h1>Review scraped conflicts</h1>
        <ScrapeConflictCountText
          count={properties.scrape.scrapeConflicts.length}
        />
        {properties.scrape.scrapeProgress.count > 0 && (
          <ScrapeConflictFilledText
            count={properties.scrape.scrapeProgress.count}
          />
        )}
      </div>
    );
  },
  ScrapeConflictHeaderButton = function ScrapeConflictHeaderButton(
    properties: HeaderButtonProperties,
  ): JSX.Element {
    return (
      <button className="button" onClick={properties.onClick} type="button">
        {properties.label}
      </button>
    );
  },
  ScrapeConflictHeaderActions = function ScrapeConflictHeaderActions(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <div className="inline-actions">
        <ScrapeConflictHeaderButton
          label="Keep all current"
          onClick={properties.scrape.handleKeepAllScrapedConflictsCurrent}
        />
        <ScrapeConflictHeaderButton
          label="Use all scraped"
          onClick={properties.scrape.handleUseAllScrapedConflicts}
        />
      </div>
    );
  },
  ScrapeConflictHeader = function ScrapeConflictHeader(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <div className="panel-heading">
        <ScrapeConflictHeaderCopy {...properties} />
        <ScrapeConflictHeaderActions {...properties} />
      </div>
    );
  },
  scrapeConflictOverlayHeaderModule = {
    ScrapeConflictHeader,
  };

export default scrapeConflictOverlayHeaderModule;
