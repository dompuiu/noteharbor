import type { ChangeEventHandler, JSX, MouseEventHandler } from "react";
import noteFormModule, {
  type NoteFormState,
  type TextFieldName,
} from "../../lib/note-form";
import FieldLabel from "./field-label";

const { NOTE_FIELD_LABELS, NOTE_TEXT_FIELD_NAMES, fieldInputId } =
    noteFormModule,
  IDENTITY_FIELDS = NOTE_TEXT_FIELD_NAMES.filter(
    (name) => name !== "url" && name !== "notes",
  ).map((name: TextFieldName): readonly [TextFieldName, string] => {
    const returnValue: readonly [TextFieldName, string] = [
      name,
      NOTE_FIELD_LABELS[name],
    ];
    return returnValue;
  }),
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
  NoteUrlScrapeResult = function NoteUrlScrapeResult({
    hasUndo,
    onUndo,
    resultClassName,
    scrapeSummaryText,
  }: {
    readonly hasUndo: boolean;
    readonly onUndo: () => void;
    readonly resultClassName: string;
    readonly scrapeSummaryText: string;
  }): JSX.Element {
    return (
      <div className={`scrape-result${resultClassName}`}>
        <p
          aria-atomic="true"
          aria-live="polite"
          className="scrape-result-message"
        >
          {scrapeSummaryText}
        </p>
        {hasUndo && (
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
    readonly ariaLabel: string;
    readonly buttonLabel: string;
    readonly canScrape: boolean;
    readonly onScrape: () => void;
    readonly scraping: boolean;
  }): JSX.Element {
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
  }: NoteIdentityFieldsProperties): JSX.Element {
    return (
      <>
        {IDENTITY_FIELDS.map(([name, label]) => {
          const inputId = fieldInputId(name),
            sourceId = `${inputId}-source`,
            scrapedFrom = scrapedFieldSource(name);

          let resolvedAriaDescribedby: string | undefined = sourceId;
          if (!scrapedFrom) {
            resolvedAriaDescribedby = undefined;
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
                ref={(element: LockedHTMLInputElement | null): void => {
                  if (name === "denomination") {
                    Reflect.set(firstFieldRef, "current", element);
                  }
                }}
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
  }: NoteUrlFieldProperties): JSX.Element {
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
  }: NoteNotesFieldProperties): JSX.Element {
    const notesInputId = fieldInputId("notes"),
      notesSourceId = `${notesInputId}-source`,
      notesScrapedFrom = scrapedFieldSource("notes");

    let resolvedAriaDescribedby: string | undefined = notesSourceId;
    if (!notesScrapedFrom) {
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
  readonly firstFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly form: NoteFormState;
  readonly onChange: ChangeEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly onContextMenu: MouseEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly scrapedFieldSource: (fieldName: string) => string;
}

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

interface NoteNotesFieldProperties {
  readonly form: NoteFormState;
  readonly onChange: ChangeEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly onContextMenu: MouseEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly scrapedFieldSource: (fieldName: string) => string;
}

export default noteIdentityFieldsModule;
