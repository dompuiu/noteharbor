import type {
  ChangeEventHandler,
  MouseEventHandler,
  RefObject,
} from "react";
import { fieldInputId } from "../../lib/noteForm";
import type { NoteFormState, TextFieldName } from "../../lib/noteForm";
import { FieldLabel } from "./FieldLabel";

const IDENTITY_FIELDS: [TextFieldName, string][] = [
  ["denomination", "Denomination"],
  ["issue_date", "Date"],
  ["catalog_number", "Catalog #"],
  ["grading_company", "Grading Company"],
  ["grade", "Grade"],
  ["watermark", "Watermark"],
  ["serial", "Serial"],
];

interface NoteIdentityFieldsProps {
  firstFieldRef: RefObject<HTMLInputElement | null>;
  form: NoteFormState;
  onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onContextMenu: MouseEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  scrapedFieldSource: (fieldName: string) => string;
}

export function NoteIdentityFields({
  firstFieldRef,
  form,
  onChange,
  onContextMenu,
  scrapedFieldSource,
}: NoteIdentityFieldsProps) {
  return (
    <>
      {IDENTITY_FIELDS.map(([name, label]) => {
        const inputId = fieldInputId(name);
        const sourceId = `${inputId}-source`;
        const scrapedFrom = scrapedFieldSource(name);

        return (
          <div className="field-block" key={name}>
            <FieldLabel
              htmlFor={inputId}
              label={label}
              scrapedFrom={scrapedFrom}
              sourceId={sourceId}
            />
            <input
              aria-describedby={scrapedFrom ? sourceId : undefined}
              autoComplete="off"
              data-note-editor-context-field="true"
              id={inputId}
              name={name}
              onChange={onChange}
              onContextMenu={onContextMenu}
              ref={name === "denomination" ? firstFieldRef : undefined}
              value={form[name]}
            />
          </div>
        );
      })}
    </>
  );
}

interface NoteUrlFieldProps {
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

export function NoteUrlField({
  canScrape,
  hasUndo,
  onChange,
  onContextMenu,
  onScrape,
  onUndo,
  scrapeSummaryText,
  scraping,
  url,
}: NoteUrlFieldProps) {
  return (
    <div className="field-block">
      <FieldLabel htmlFor={fieldInputId("url")} label="URL">
        {/* The report is an inline message sized to the label row, so it
            adds no height and never stretches the field paired with URL.
            Mounted even while empty so the live region exists before a
            scrape puts its report into it. */}
        <div
          className={`scrape-result${scrapeSummaryText ? "" : " scrape-result--idle"}`}
        >
          <p
            aria-atomic="true"
            aria-live="polite"
            className="scrape-result-message"
          >
            {scrapeSummaryText}
          </p>
          {hasUndo ? (
            <button
              className="scrape-result-undo"
              onClick={onUndo}
              title="Restore the fields this scrape changed"
              type="button"
            >
              Undo
            </button>
          ) : null}
        </div>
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
        <button
          aria-busy={scraping || undefined}
          aria-label={
            scraping ? "Scraping grading page…" : "Scrape grading page"
          }
          className="button url-scrape-button"
          disabled={!canScrape}
          onClick={onScrape}
          title="Scrape the grading page at this URL with Auto Populate — opens Chrome and the tab if needed"
          type="button"
        >
          {scraping ? (
            <span aria-hidden="true" className="scrape-spinner" />
          ) : (
            <span aria-hidden="true">✦</span>
          )}
          <span>{scraping ? "Scraping…" : "Scrape page"}</span>
        </button>
      </div>
    </div>
  );
}

interface NoteNotesFieldProps {
  form: NoteFormState;
  onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onContextMenu: MouseEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  scrapedFieldSource: (fieldName: string) => string;
}

export function NoteNotesField({
  form,
  onChange,
  onContextMenu,
  scrapedFieldSource,
}: NoteNotesFieldProps) {
  const notesInputId = fieldInputId("notes");
  const notesSourceId = `${notesInputId}-source`;
  const notesScrapedFrom = scrapedFieldSource("notes");

  return (
    <div className="field-block full-span">
      <FieldLabel
        htmlFor={notesInputId}
        label="Notes"
        scrapedFrom={notesScrapedFrom}
        sourceId={notesSourceId}
      />
      <textarea
        aria-describedby={notesScrapedFrom ? notesSourceId : undefined}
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
}
