/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/no-ternary, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Scrape conflict overlay renders conflict cards and bulk decisions for one scrape review. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { ConflictDecision, ScrapeConflict } from "../../lib/note-scrape";
import type { NoteScrapeController } from "../../lib/use-note-scrape";

interface ScrapeConflictOverlayProperties {
  readonly scrape: NoteScrapeController;
}

const CONFLICT_CHOICES: readonly {
    readonly label: string;
    readonly value: ConflictDecision;
  }[] = [
    { label: "Keep current", value: "keep" },
    { label: "Use scraped", value: "replace" },
  ],
  ScrapeConflictCard = function ScrapeConflictCard(properties: {
    readonly conflict: ScrapeConflict;
    readonly scrape: NoteScrapeController;
  }): JSX.Element {
    return (
      <div class="scrape-conflict-card">
        <div class="scrape-conflict-card-header">
          <h2>{properties.conflict.label}</h2>
        </div>
        <div class="scrape-conflict-values">
          <div class="scrape-conflict-value-block">
            <span class="eyebrow">Current</span>
            <p>{properties.conflict.currentValue}</p>
          </div>
          <div class="scrape-conflict-value-block">
            <span class="eyebrow">Scraped</span>
            <p>{properties.conflict.scrapedValue}</p>
          </div>
        </div>
        <div
          aria-label={`${properties.conflict.label} scrape decision`}
          class="scrape-conflict-choice-row"
          role="radiogroup"
        >
          <For each={CONFLICT_CHOICES}>
            {(choice) => (
              <label class="scrape-conflict-choice">
                <input
                  checked={
                    (properties.scrape.scrapeConflictSelections[
                      properties.conflict.fieldName
                    ] ?? "keep") === choice.value
                  }
                  name={`scrape-conflict-${properties.conflict.fieldName}`}
                  onChange={(): void => {
                    properties.scrape.handleScrapeConflictSelection(
                      properties.conflict.fieldName,
                      choice.value,
                    );
                  }}
                  type="radio"
                />
                <span>{choice.label}</span>
              </label>
            )}
          </For>
        </div>
      </div>
    );
  },
  ScrapeConflictOverlay = function ScrapeConflictOverlay(
    properties: ScrapeConflictOverlayProperties,
  ): JSX.Element {
    const scrape = (): NoteScrapeController => properties.scrape;
    return (
      <section class="edit-note-overlay scrape-conflict-overlay">
        <div class="edit-note-overlay-frame">
          <div class="edit-note-overlay-content">
            <div class="panel scrape-conflict-panel">
              <div class="panel-heading">
                <div>
                  <p class="eyebrow">Scrape review</p>
                  <h1>Review scraped conflicts</h1>
                  <p>
                    {scrape().scrapeConflicts.length} conflicting field
                    {scrape().scrapeConflicts.length !== 1 && "s"} need a
                    decision.
                  </p>
                  <Show when={scrape().scrapeProgress.count > 0}>
                    <p class="muted">
                      {scrape().scrapeProgress.count} empty field
                      {scrape().scrapeProgress.count === 1
                        ? " was"
                        : "s were"}{" "}
                      filled automatically.
                    </p>
                  </Show>
                </div>
                <div class="inline-actions">
                  <button
                    class="button"
                    onClick={scrape().handleKeepAllScrapedConflictsCurrent}
                    type="button"
                  >
                    Keep all current
                  </button>
                  <button
                    class="button"
                    onClick={scrape().handleUseAllScrapedConflicts}
                    type="button"
                  >
                    Use all scraped
                  </button>
                </div>
              </div>
              <div class="scrape-conflict-list">
                <For each={scrape().scrapeConflicts}>
                  {(conflict) => {
                    return (
                      <ScrapeConflictCard
                        conflict={conflict}
                        scrape={scrape()}
                      />
                    );
                  }}
                </For>
              </div>
              <div class="scrape-conflict-footer">
                <button
                  class="button"
                  onClick={scrape().handleCancelScrapeConflicts}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  class="button button-primary"
                  onClick={scrape().handleApplyScrapeConflictSelections}
                  type="button"
                >
                  Apply selected changes
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  };

export default ScrapeConflictOverlay;
