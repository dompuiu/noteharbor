import type { ChangeEventHandler, MouseEventHandler, RefObject } from "react";
import noteFormModule, {
  type NoteFormState,
  type TextFieldName,
} from "../../lib/note-form";
import FieldLabel from "./field-label";

const { NOTE_FIELD_LABELS, NOTE_TEXT_FIELD_NAMES, fieldInputId } =
    noteFormModule,
  IDENTITY_FIELDS = NOTE_TEXT_FIELD_NAMES.filter(
    (name) => name !== "url" && name !== "notes",
  ).map((name) => [name, NOTE_FIELD_LABELS[name]] as [TextFieldName, string]),
  scrapeResultClassName = function scrapeResultClassName(
    scrapeSummaryText: string,
  ): string {
    if (scrapeSummaryText) {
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
  scrapeButtonIcon = function scrapeButtonIcon(isScraping: boolean) {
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
  NoteUrlScrapeResult = function NoteUrlScrapeResult({
    hasUndo,
    onUndo,
    resultClassName,
    scrapeSummaryText,
  }: {
    hasUndo: boolean;
    onUndo: () => void;
    resultClassName: string;
    scrapeSummaryText: string;
  }) {
    return (
      <div className={`scrape-result${resultClassName}`}>
        <p
          aria-atomic="true"
          aria-live="polite"
          className="scrape-result-message"
        >
          {scrapeSummaryText}
        </p>
        {Boolean(hasUndo) && (
          <button
            className="scrape-result-undo"
            onClick={onUndo}
            title="Restore the fields this scrape changed"
            type="button"
          >
            Undo
          </button>
        )}
      </div>
    );
  },
  NoteUrlScrapeButton = function NoteUrlScrapeButton({
    ariaLabel,
    buttonLabel,
    canScrape,
    onScrape,
    scraping,
  }: {
    ariaLabel: string;
    buttonLabel: string;
    canScrape: boolean;
    onScrape: () => void;
    scraping: boolean;
  }) {
    return (
      <button
        aria-busy={scraping || undefined}
        aria-label={ariaLabel}
        className="button url-scrape-button"
        disabled={!canScrape}
        onClick={onScrape}
        title="Scrape the grading page at this URL with Auto Populate — opens Chrome and the tab if needed"
        type="button"
      >
        {scrapeButtonIcon(scraping)}
        <span>{buttonLabel}</span>
      </button>
    );
  },
  NoteIdentityFields = function NoteIdentityFields({
    firstFieldRef,
    form,
    onChange,
    onContextMenu,
    scrapedFieldSource,
  }: NoteIdentityFieldsProperties) {
    return (
      <>
        {IDENTITY_FIELDS.map(([name, label]) => {
          const inputId = fieldInputId(name),
            sourceId = `${inputId}-source`,
            scrapedFrom = scrapedFieldSource(name);

          let resolvedAriaDescribedby, resolvedReference;
          if (scrapedFrom) {
            resolvedAriaDescribedby = sourceId;
          } else {
            resolvedAriaDescribedby = undefined;
          }

          if (name === "denomination") {
            resolvedReference = firstFieldRef;
          } else {
            resolvedReference = undefined;
          }
          return (
            <div className="field-block" key={name}>
              <FieldLabel
                htmlFor={inputId}
                label={label}
                scrapedFrom={scrapedFrom}
                sourceId={sourceId}
              />
              <input
                aria-describedby={resolvedAriaDescribedby}
                autoComplete="off"
                data-note-editor-context-field="true"
                id={inputId}
                name={name}
                onChange={onChange}
                onContextMenu={onContextMenu}
                ref={resolvedReference}
                value={form[name]}
              />
            </div>
          );
        })}
      </>
    );
  },
  NoteUrlField = function NoteUrlField({
    canScrape,
    hasUndo,
    onChange,
    onContextMenu,
    onScrape,
    onUndo,
    scrapeSummaryText,
    scraping,
    url,
  }: NoteUrlFieldProperties) {
    const resultClassName = scrapeResultClassName(scrapeSummaryText),
      ariaLabel = scrapeAriaLabel(scraping),
      buttonLabel = scrapeButtonLabel(scraping);

    return (
      <div className="field-block">
        <FieldLabel htmlFor={fieldInputId("url")} label="URL">
          {/* The report is an inline message sized to the label row, so it
            adds no height and never stretches the field paired with URL.
            Mounted even while empty so the live region exists before a
            scrape puts its report into it. */}
          <NoteUrlScrapeResult
            hasUndo={hasUndo}
            onUndo={onUndo}
            resultClassName={resultClassName}
            scrapeSummaryText={scrapeSummaryText}
          />
        </FieldLabel>
        <div className="url-field-row">
          <input
            autoComplete="off"
            data-note-editor-context-field="true"
            id={fieldInputId("url")}
            name="url"
            onChange={onChange}
            onContextMenu={onContextMenu}
            value={url}
          />
          <NoteUrlScrapeButton
            ariaLabel={ariaLabel}
            buttonLabel={buttonLabel}
            canScrape={canScrape}
            onScrape={onScrape}
            scraping={scraping}
          />
        </div>
      </div>
    );
  },
  NoteNotesField = function NoteNotesField({
    form,
    onChange,
    onContextMenu,
    scrapedFieldSource,
  }: NoteNotesFieldProperties) {
    const notesInputId = fieldInputId("notes"),
      notesSourceId = `${notesInputId}-source`,
      notesScrapedFrom = scrapedFieldSource("notes");

    let resolvedAriaDescribedby;
    if (notesScrapedFrom) {
      resolvedAriaDescribedby = notesSourceId;
    } else {
      resolvedAriaDescribedby = undefined;
    }
    return (
      <div className="field-block full-span">
        <FieldLabel
          htmlFor={notesInputId}
          label="Notes"
          scrapedFrom={notesScrapedFrom}
          sourceId={notesSourceId}
        />
        <textarea
          aria-describedby={resolvedAriaDescribedby}
          autoComplete="off"
          className="note-textarea"
          data-note-editor-context-field="true"
          id={notesInputId}
          name="notes"
          onChange={onChange}
          onContextMenu={onContextMenu}
          rows={4}
          value={form.notes}
        />
      </div>
    );
  },
  noteIdentityFieldsModule = {
    NoteIdentityFields,
    NoteNotesField,
    NoteUrlField,
  };

interface NoteIdentityFieldsProperties {
  firstFieldRef: RefObject<HTMLInputElement | null>;
  form: NoteFormState;
  onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onContextMenu: MouseEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  scrapedFieldSource: (fieldName: string) => string;
}

interface NoteUrlFieldProperties {
  canScrape: boolean;
  hasUndo: boolean;
  onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onContextMenu: MouseEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onScrape: () => void;
  onUndo: () => void;
  scrapeSummaryText: string;
  scraping: boolean;
  url: string;
}

interface NoteNotesFieldProperties {
  form: NoteFormState;
  onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onContextMenu: MouseEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  scrapedFieldSource: (fieldName: string) => string;
}

export default noteIdentityFieldsModule;
