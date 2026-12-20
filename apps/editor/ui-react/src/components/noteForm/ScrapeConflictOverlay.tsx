import type { NoteScrapeController } from "../../lib/useNoteScrape";

interface ScrapeConflictOverlayProps {
  scrape: NoteScrapeController;
}

const ScrapeConflictOverlay = function ScrapeConflictOverlay({
  scrape,
}: ScrapeConflictOverlayProps) {
  let content;
  if (scrape.scrapeProgress.count) {
    let content2;
    if (scrape.scrapeProgress.count === 1) {
      content2 = " was";
    } else {
      content2 = "s were";
    }
    content = (
      <p className="muted">
        {scrape.scrapeProgress.count} empty field
        {content2} filled automatically.
      </p>
    );
  } else {
    content = undefined;
  }
  return (
    <section className="edit-note-overlay scrape-conflict-overlay">
      <div className="edit-note-overlay-frame">
        <div className="edit-note-overlay-content">
          <div className="panel scrape-conflict-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Scrape review</p>
                <h1>Review scraped conflicts</h1>
                <p>
                  {scrape.scrapeConflicts.length} conflicting field
                  {scrape.scrapeConflicts.length !== 1 && "s"} need a decision.
                </p>
                {content}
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

            <div className="scrape-conflict-list">
              {scrape.scrapeConflicts.map((conflict) => {
                const inputName = `scrape-conflict-${conflict.fieldName}`,
                  selection =
                    scrape.scrapeConflictSelections[conflict.fieldName] ??
                    "keep";

                return (
                  <div
                    className="scrape-conflict-card"
                    key={conflict.fieldName}
                  >
                    <div className="scrape-conflict-card-header">
                      <h2>{conflict.label}</h2>
                    </div>
                    <div className="scrape-conflict-values">
                      <div className="scrape-conflict-value-block">
                        <span className="eyebrow">Current</span>
                        <p>{conflict.currentValue}</p>
                      </div>
                      <div className="scrape-conflict-value-block">
                        <span className="eyebrow">Scraped</span>
                        <p>{conflict.scrapedValue}</p>
                      </div>
                    </div>
                    <div
                      className="scrape-conflict-choice-row"
                      role="radiogroup"
                      aria-label={`${conflict.label} scrape decision`}
                    >
                      <label className="scrape-conflict-choice">
                        <input
                          checked={selection === "keep"}
                          name={inputName}
                          onChange={() =>
                            scrape.handleScrapeConflictSelection(
                              conflict.fieldName,
                              "keep",
                            )
                          }
                          type="radio"
                        />
                        <span>Keep current</span>
                      </label>
                      <label className="scrape-conflict-choice">
                        <input
                          checked={selection === "replace"}
                          name={inputName}
                          onChange={() =>
                            scrape.handleScrapeConflictSelection(
                              conflict.fieldName,
                              "replace",
                            )
                          }
                          type="radio"
                        />
                        <span>Use scraped</span>
                      </label>
                    </div>
                  </div>
                );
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
        </div>
      </div>
    </section>
  );
};

export default ScrapeConflictOverlay;
