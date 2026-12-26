"use no memo";

import type { JSX } from "react";
import type { NoteScrapeController } from "../../lib/use-note-scrape";
import scrapeConflictOverlayPartsModule from "./scrape-conflict-overlay-parts";

interface ScrapeControllerProperties {
  readonly scrape: NoteScrapeController;
}

interface ScrapeConflictFrameProperties {
  readonly children: LockedReactNode;
}

const { ScrapeConflictPanel } = scrapeConflictOverlayPartsModule,
  ScrapeConflictFrame = function ScrapeConflictFrame({
    children,
  }: ScrapeConflictFrameProperties): JSX.Element {
    return (
      <div className="edit-note-overlay-frame">
        <div className="edit-note-overlay-content">{children}</div>
      </div>
    );
  },
  ScrapeConflictOverlay = function ScrapeConflictOverlay(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <section className="edit-note-overlay scrape-conflict-overlay">
        <ScrapeConflictFrame>
          <ScrapeConflictPanel {...properties} />
        </ScrapeConflictFrame>
      </section>
    );
  };

export default ScrapeConflictOverlay;
