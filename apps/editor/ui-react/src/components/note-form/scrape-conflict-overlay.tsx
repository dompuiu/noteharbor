import type { ConflictDecision, ScrapeConflict } from "../../lib/note-scrape";
import type { JSX } from "react";
import type { NoteScrapeController } from "../../lib/use-note-scrape";

interface ScrapeControllerProperties {
  readonly scrape: NoteScrapeController;
}

interface ScrapeConflictCardProperties {
  readonly conflict: ScrapeConflict;
  readonly scrape: NoteScrapeController;
}

interface ConflictChoice {
  readonly label: string;
  readonly value: ConflictDecision;
}

interface ScrapeConflictChoiceProperties {
  readonly checked: boolean;
  readonly inputName: string;
  readonly label: string;
  readonly onSelect: () => void;
}

interface ScrapeConflictFrameProperties {
  readonly children: LockedReactNode;
}

interface ScrapeConflictValueProperties {
  readonly label: string;
  readonly value: string;
}

const conflictChoices: ConflictChoice[] = [
    { label: "Keep current", value: "keep" },
    { label: "Use scraped", value: "replace" },
  ],
  ScrapeConflictHeader = function ScrapeConflictHeader({
    scrape,
  }: ScrapeControllerProperties): JSX.Element {
    let filledSuffix = "s were";
    if (scrape.scrapeProgress.count === 1) {
      filledSuffix = " was";
    }
    return (
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Scrape review</p>
          <h1>Review scraped conflicts</h1>
          <p>
            {scrape.scrapeConflicts.length} conflicting field
            {scrape.scrapeConflicts.length !== 1 && "s"} need a decision.
          </p>
          {Boolean(scrape.scrapeProgress.count) && (
            <p className="muted">
              {scrape.scrapeProgress.count} empty field
              {filledSuffix} filled automatically.
            </p>
          )}
        </div>
        <div className="inline-actions">
          <button
            className="button"
            onClick={scrape.handleKeepAllScrapedConflictsCurrent}
            type="button"
          >
            Keep all current
          </button>
          <button
            className="button"
            onClick={scrape.handleUseAllScrapedConflicts}
            type="button"
          >
            Use all scraped
          </button>
        </div>
      </div>
    );
  },
  ScrapeConflictValue = function ScrapeConflictValue({
    label,
    value,
  }: ScrapeConflictValueProperties): JSX.Element {
    return (
      <div className="scrape-conflict-value-block">
        <span className="eyebrow">{label}</span>
        <p>{value}</p>
      </div>
    );
  },
  ScrapeConflictChoice = function ScrapeConflictChoice({
    checked,
    inputName,
    label,
    onSelect,
  }: ScrapeConflictChoiceProperties): JSX.Element {
    return (
      <label className="scrape-conflict-choice">
        <input
          checked={checked}
          name={inputName}
          onChange={onSelect}
          type="radio"
        />
        <span>{label}</span>
      </label>
    );
  },
  ScrapeConflictCard = function ScrapeConflictCard({
    conflict,
    scrape,
  }: ScrapeConflictCardProperties): JSX.Element {
    const inputName = `scrape-conflict-${conflict.fieldName}`,
      selection = scrape.scrapeConflictSelections[conflict.fieldName] ?? "keep";

    return (
      <div className="scrape-conflict-card">
        <div className="scrape-conflict-card-header">
          <h2>{conflict.label}</h2>
        </div>
        <div className="scrape-conflict-values">
          <ScrapeConflictValue label="Current" value={conflict.currentValue} />
          <ScrapeConflictValue label="Scraped" value={conflict.scrapedValue} />
        </div>
        <div
          className="scrape-conflict-choice-row"
          role="radiogroup"
          aria-label={`${conflict.label} scrape decision`}
        >
          {conflictChoices.map((choice) => {
            const returnValue = (
              <ScrapeConflictChoice
                checked={selection === choice.value}
                inputName={inputName}
                key={choice.value}
                label={choice.label}
                onSelect={() => {
                  scrape.handleScrapeConflictSelection(
                    conflict.fieldName,
                    choice.value,
                  );
                }}
              />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  },
  ScrapeConflictPanel = function ScrapeConflictPanel({
    scrape,
  }: ScrapeControllerProperties): JSX.Element {
    return (
      <div className="panel scrape-conflict-panel">
        <ScrapeConflictHeader scrape={scrape} />

        <div className="scrape-conflict-list">
          {scrape.scrapeConflicts.map((conflict) => {
            const returnValue = (
              <ScrapeConflictCard
                conflict={conflict}
                key={conflict.fieldName}
                scrape={scrape}
              />
            );
            return returnValue;
          })}
        </div>

        <div className="scrape-conflict-footer">
          <button
            className="button"
            onClick={scrape.handleCancelScrapeConflicts}
            type="button"
          >
            Cancel
          </button>
          <button
            className="button button-primary"
            onClick={scrape.handleApplyScrapeConflictSelections}
            type="button"
          >
            Apply selected changes
          </button>
        </div>
      </div>
    );
  },
  ScrapeConflictFrame = function ScrapeConflictFrame({
    children,
  }: ScrapeConflictFrameProperties): JSX.Element {
    return (
      <div className="edit-note-overlay-frame">
        <div className="edit-note-overlay-content">{children}</div>
      </div>
    );
  },
  ScrapeConflictOverlay = function ScrapeConflictOverlay({
    scrape,
  }: ScrapeControllerProperties): JSX.Element {
    return (
      <section className="edit-note-overlay scrape-conflict-overlay">
        <ScrapeConflictFrame>
          <ScrapeConflictPanel scrape={scrape} />
        </ScrapeConflictFrame>
      </section>
    );
  };

export default ScrapeConflictOverlay;
