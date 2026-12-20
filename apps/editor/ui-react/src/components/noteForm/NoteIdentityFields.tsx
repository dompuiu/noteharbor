import type { ChangeEventHandler, MouseEventHandler, RefObject } from "react";
import {
  fieldInputId,
  NOTE_FIELD_LABELS,
  NOTE_TEXT_FIELD_NAMES,
} from "../../lib/noteForm";
import type { NoteFormState, TextFieldName } from "../../lib/noteForm";
import { FieldLabel } from "./FieldLabel";

let IDENTITY_FIELDS = NOTE_TEXT_FIELD_NAMES.filter(
  (name) => name !== "url" && name !== "notes",
).map((name) => [name, NOTE_FIELD_LABELS[name]] as [TextFieldName, string]);

export const NoteIdentityFields = function NoteIdentityFields({
    firstFieldRef,
    form,
    onChange,
    onContextMenu,
    scrapedFieldSource,
  }: NoteIdentityFieldsProps) {
    return (
      <>
        {IDENTITY_FIELDS.map(([name, label]) => {
          const inputId = fieldInputId(name),
            sourceId = `${inputId}-source`,
            scrapedFrom = scrapedFieldSource(name);

          let resolvedAriaDescribedby, resolvedRef;
          if (scrapedFrom) {
            resolvedAriaDescribedby = sourceId;
          } else {
            resolvedAriaDescribedby = undefined;
          }

          if (name === "denomination") {
            resolvedRef = firstFieldRef;
          } else {
            resolvedRef = undefined;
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
                ref={resolvedRef}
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
  }: NoteUrlFieldProps) {
    let resolvedClassName, resolvedAriaLabel, content, content2;
    if (scrapeSummaryText) {
      resolvedClassName = "";
    } else {
      resolvedClassName = " scrape-result--idle";
    }

    if (scraping) {
      resolvedAriaLabel = "Scraping grading page…";
    } else {
      resolvedAriaLabel = "Scrape grading page";
    }

    if (scraping) {
      content = <span aria-hidden="true" className="scrape-spinner" />;
    } else {
      content = <span aria-hidden="true">✦</span>;
    }

    if (scraping) {
      content2 = "Scraping…";
    } else {
      content2 = "Scrape page";
    }
    return (
      <div className="field-block">
        <FieldLabel htmlFor={fieldInputId("url")} label="URL">
          {/* The report is an inline message sized to the label row, so it
            adds no height and never stretches the field paired with URL.
            Mounted even while empty so the live region exists before a
            scrape puts its report into it. */}
          <div className={`scrape-result${resolvedClassName}`}>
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
            aria-label={resolvedAriaLabel}
            className="button url-scrape-button"
            disabled={!canScrape}
            onClick={onScrape}
            title="Scrape the grading page at this URL with Auto Populate — opens Chrome and the tab if needed"
            type="button"
          >
            {content}
            <span>{content2}</span>
          </button>
        </div>
      </div>
    );
  },
  NoteNotesField = function NoteNotesField({
    form,
    onChange,
    onContextMenu,
    scrapedFieldSource,
  }: NoteNotesFieldProps) {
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
  };

interface NoteIdentityFieldsProps {
  firstFieldRef: RefObject<HTMLInputElement | null>;
  form: NoteFormState;
  onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onContextMenu: MouseEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  scrapedFieldSource: (fieldName: string) => string;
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

interface NoteNotesFieldProps {
  form: NoteFormState;
  onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onContextMenu: MouseEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  scrapedFieldSource: (fieldName: string) => string;
}
