"use no memo";

import type { ChangeEventHandler, JSX, MouseEventHandler } from "react";
import FieldLabel from "./field-label";
import noteFormModule from "../../lib/note-form";

interface NoteUrlFieldProperties {
  readonly canScrape: boolean;
  readonly hasUndo: boolean;
  readonly onChange: ChangeEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly onContextMenu: MouseEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly onScrape: () => void;
  readonly onUndo: () => void;
  readonly scrapeSummaryText: string;
  readonly scraping: boolean;
  readonly url: string;
}

const { fieldInputId } = noteFormModule,
  scrapeResultClassName = function scrapeResultClassName(
    scrapeSummaryText: string,
  ): string {
    if (scrapeSummaryText.length > 0) {
      return "";
    }
    return " scrape-result--idle";
  },
  scrapeAriaLabel = function scrapeAriaLabel(isScraping: boolean): string {
    if (isScraping) {
      return "Scraping grading page…";
    }
    return "Scrape grading page";
  },
  scrapeButtonIcon = function scrapeButtonIcon(
    isScraping: boolean,
  ): JSX.Element {
    if (isScraping) {
      return <span aria-hidden="true" className="scrape-spinner" />;
    }
    return <span aria-hidden="true">✦</span>;
  },
  scrapeButtonLabel = function scrapeButtonLabel(isScraping: boolean): string {
    if (isScraping) {
      return "Scraping…";
    }
    return "Scrape page";
  },
  ScrapeUndoButton = function ScrapeUndoButton({
    onUndo,
  }: {
    readonly onUndo: () => void;
  }): JSX.Element {
    return (
      <button
        className="scrape-result-undo"
        onClick={onUndo}
        title="Restore the fields this scrape changed"
        type="button"
      >
        Undo
      </button>
    );
  },
  ScrapeResultMessage = function ScrapeResultMessage({
    scrapeSummaryText,
  }: {
    readonly scrapeSummaryText: string;
  }): JSX.Element {
    return (
      <p
        aria-atomic="true"
        aria-live="polite"
        className="scrape-result-message"
      >
        {scrapeSummaryText}
      </p>
    );
  },
  NoteUrlScrapeResult = function NoteUrlScrapeResult({
    hasUndo,
    onUndo,
    scrapeSummaryText,
  }: {
    readonly hasUndo: boolean;
    readonly onUndo: () => void;
    readonly scrapeSummaryText: string;
  }): JSX.Element {
    return (
      <div
        className={`scrape-result${scrapeResultClassName(scrapeSummaryText)}`}
      >
        <ScrapeResultMessage scrapeSummaryText={scrapeSummaryText} />
        {hasUndo && <ScrapeUndoButton onUndo={onUndo} />}
      </div>
    );
  },
  NoteUrlScrapeButton = function NoteUrlScrapeButton(
    properties: NoteUrlFieldProperties,
  ): JSX.Element {
    return (
      <button
        aria-busy={properties.scraping || undefined}
        aria-label={scrapeAriaLabel(properties.scraping)}
        className="button url-scrape-button"
        disabled={!properties.canScrape}
        onClick={properties.onScrape}
        title="Scrape the grading page at this URL with Auto Populate — opens Chrome and the tab if needed"
        type="button"
      >
        {scrapeButtonIcon(properties.scraping)}
        <span>{scrapeButtonLabel(properties.scraping)}</span>
      </button>
    );
  },
  UrlFieldLabel = function UrlFieldLabel(
    properties: NoteUrlFieldProperties,
  ): JSX.Element {
    return (
      <FieldLabel htmlFor={fieldInputId("url")} label="URL">
        <NoteUrlScrapeResult
          hasUndo={properties.hasUndo}
          onUndo={properties.onUndo}
          scrapeSummaryText={properties.scrapeSummaryText}
        />
      </FieldLabel>
    );
  },
  UrlInputRow = function UrlInputRow(
    properties: NoteUrlFieldProperties,
  ): JSX.Element {
    return (
      <div className="url-field-row">
        <input
          autoComplete="off"
          data-note-editor-context-field="true"
          id={fieldInputId("url")}
          name="url"
          onChange={properties.onChange}
          onContextMenu={properties.onContextMenu}
          value={properties.url}
        />
        <NoteUrlScrapeButton {...properties} />
      </div>
    );
  },
  NoteUrlField = function NoteUrlField(
    properties: NoteUrlFieldProperties,
  ): JSX.Element {
    return (
      <div className="field-block">
        <UrlFieldLabel {...properties} />
        <UrlInputRow {...properties} />
      </div>
    );
  },
  noteUrlFieldModule = {
    NoteUrlField,
  };

export default noteUrlFieldModule;
