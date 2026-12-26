"use no memo";

import type { JSX } from "react";
import type { NoteScrapeController } from "../../lib/use-note-scrape";
import scrapeConflictOverlayCardModule from "./scrape-conflict-overlay-card";
import scrapeConflictOverlayHeaderModule from "./scrape-conflict-overlay-header";

interface ScrapeControllerProperties {
  readonly scrape: NoteScrapeController;
}

interface FooterButtonProperties {
  readonly buttonClassName: string;
  readonly label: string;
  readonly onClick: () => void;
}

const { ScrapeConflictList } = scrapeConflictOverlayCardModule,
  { ScrapeConflictHeader } = scrapeConflictOverlayHeaderModule,
  ScrapeConflictFooterButton = function ScrapeConflictFooterButton(
    properties: FooterButtonProperties,
  ): JSX.Element {
    return (
      <button
        className={properties.buttonClassName}
        onClick={properties.onClick}
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  ScrapeConflictCancelButton = function ScrapeConflictCancelButton(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <ScrapeConflictFooterButton
        buttonClassName="button"
        label="Cancel"
        onClick={properties.scrape.handleCancelScrapeConflicts}
      />
    );
  },
  ScrapeConflictApplyButton = function ScrapeConflictApplyButton(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <ScrapeConflictFooterButton
        buttonClassName="button button-primary"
        label="Apply selected changes"
        onClick={properties.scrape.handleApplyScrapeConflictSelections}
      />
    );
  },
  ScrapeConflictFooter = function ScrapeConflictFooter(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <div className="scrape-conflict-footer">
        <ScrapeConflictCancelButton {...properties} />
        <ScrapeConflictApplyButton {...properties} />
      </div>
    );
  },
  ScrapeConflictPanel = function ScrapeConflictPanel(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <div className="panel scrape-conflict-panel">
        <ScrapeConflictHeader {...properties} />
        <ScrapeConflictList {...properties} />
        <ScrapeConflictFooter {...properties} />
      </div>
    );
  },
  scrapeConflictOverlayPartsModule = {
    ScrapeConflictPanel,
  };

export default scrapeConflictOverlayPartsModule;
