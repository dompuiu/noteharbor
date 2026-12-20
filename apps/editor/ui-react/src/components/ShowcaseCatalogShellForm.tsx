import { useRef, useState } from "react";
import type { ComponentType, FormEvent } from "react";
import {
  catalogEntryCaption,
  catalogEntryIdentity,
  normalizeCatalogEntry,
} from "../lib/showcaseTree";
import { ShowcaseCardNotes } from "./ShowcaseCardNotes";
import { ShowcaseCatalogWell } from "./ShowcaseCatalogWell";
import type { CatalogEntry } from "../types/domain";
import { textValue } from "../lib/text";

// ShowcaseCatalogWell is still untyped; the form passes it the preview's
// Identity and the card grid passes no identity.
const ShowcaseCatalogWellView =
    ShowcaseCatalogWell as unknown as ComponentType<{
      identity?: string | null;
    }>,
  // Shared by the merged Add dialog and the Edit details dialog. A catalog shell
  // Is only a planned position: catalog metadata and its own reminder, never a
  // Library note. Commas split several shells that share the remaining fields.
  parseCatalogNumbers = function parseCatalogNumbers(raw: unknown): string[] {
    return textValue(raw ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  },
  ShowcaseCatalogShellForm = function ShowcaseCatalogShellForm({
    entry = null,
    onAdd,
    onClose,
    parentLabel = "this Category or Grouping",
    submitLabel = "Add placeholders",
  }: ShowcaseCatalogShellFormProps) {
    const editing = entry != null,
      [catalogs, setCatalogs] = useState(entry?.catalog_number ?? ""),
      [denomination, setDenomination] = useState(entry?.denomination ?? ""),
      [issueDate, setIssueDate] = useState(entry?.issue_date ?? ""),
      [source, setSource] = useState(entry?.source ?? ""),
      [notes, setNotes] = useState(entry?.notes ?? ""),
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      firstFieldRef = useRef<HTMLInputElement | null>(null);
    let catalogNumbers: string[],
      entryCount,
      preview,
      previewIdentity,
      canSubmit,
      submit,
      content,
      resolvedAriaLabel,
      content2,
      content3,
      content4;
    if (editing) {
      if (catalogs.trim()) {
        catalogNumbers = [catalogs.trim()];
      } else {
        catalogNumbers = [];
      }
    } else {
      catalogNumbers = parseCatalogNumbers(catalogs);
    }

    entryCount = catalogNumbers.length;
    preview = normalizeCatalogEntry({
      catalog_number: catalogNumbers[0] ?? "",
      denomination,
      issue_date: issueDate,
      notes,
      source,
    });
    previewIdentity = catalogEntryIdentity(preview);
    canSubmit = entryCount > 0 && !busy;

    submit = async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      if (!canSubmit) {
        return;
      }

      const details = { denomination, issue_date: issueDate, notes, source };
      let entries;
      if (editing) {
        entries = [
          normalizeCatalogEntry({
            ...details,
            catalog_number: catalogNumbers[0],
          }),
        ];
      } else {
        entries = catalogNumbers.map((catalogNumber) =>
          normalizeCatalogEntry({
            ...details,
            catalog_number: catalogNumber,
          }),
        );
      }

      setBusy(true);
      setError("");

      try {
        await onAdd?.(entries);
        onClose?.();
      } catch (submitError) {
        let value;
        if (submitError instanceof Error) {
          value = submitError.message;
        } else {
          value = "";
        }
        setError(value || "Could not add the placeholders.");
        setBusy(false);
      }
    };

    if (editing) {
      content = "Catalog number";
    } else {
      content = "Catalog numbers";
    }

    if (editing) {
      resolvedAriaLabel = "Catalog number";
    } else {
      resolvedAriaLabel = "Catalog numbers";
    }

    if (editing) {
      content2 = "The catalog value this placeholder holds, for example 22a.";
    } else {
      content2 =
        "One placeholder per catalog value, separated by commas: 22a, 22b, 22c.";
    }

    if (editing) {
      content3 = `Updates ${previewIdentity}.`;
    } else {
      let text2;
      if (entryCount === 1) {
        text2 = "placeholder";
      } else {
        text2 = "placeholders";
      }
      content3 = `${entryCount} ${text2} will be added to ${parentLabel}.`;
    }

    if (editing) {
      content4 = "Save details";
    } else if (entryCount) {
      let text3;
      if (entryCount === 1) {
        text3 = "placeholder";
      } else {
        text3 = "placeholders";
      }
      content4 = `Add ${entryCount} ${text3}`;
    } else {
      content4 = submitLabel;
    }
    return (
      <form className="showcase-shell-form" onSubmit={submit}>
        <div className="showcase-shell-form-grid">
          <div className="showcase-entry-fields">
            <label className="field-block">
              <span>{content}</span>
              <input
                aria-label={resolvedAriaLabel}
                autoFocus
                onChange={(event) => setCatalogs(event.target.value)}
                ref={firstFieldRef}
                type="text"
                value={catalogs}
              />
              <small className="field-help">{content2}</small>
            </label>

            <div className="showcase-entry-row">
              <label className="field-block">
                <span>Denomination</span>
                <input
                  aria-label="Denomination"
                  onChange={(event) => setDenomination(event.target.value)}
                  type="text"
                  value={denomination}
                />
                <small className="field-help">For example, 20 lei.</small>
              </label>
              <label className="field-block">
                <span>Issue date</span>
                <input
                  aria-label="Issue date"
                  onChange={(event) => setIssueDate(event.target.value)}
                  type="text"
                  value={issueDate}
                />
                <small className="field-help">For example, 1877.</small>
              </label>
            </div>

            <label className="field-block">
              <span>Source (optional)</span>
              <input
                aria-label="Source"
                onChange={(event) => setSource(event.target.value)}
                type="text"
                value={source}
              />
              <small className="field-help">
                Where the planned card comes from, for example a catalog.
              </small>
            </label>

            <label className="field-block">
              <span>Notes</span>
              <textarea
                aria-label="Notes"
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                value={notes}
              />
              <small className="field-help">
                Anything to remember while hunting this one down.
              </small>
            </label>
          </div>

          <div className="showcase-entry-preview">
            <p className="muted showcase-entry-preview-label">
              Placeholder preview
            </p>
            <div className="showcase-entry-preview-card">
              <ShowcaseCatalogWellView identity={previewIdentity} />
              <span className="showcase-card-caption-row">
                <span className="showcase-card-caption">
                  {catalogEntryCaption(preview)}
                </span>
              </span>
              <ShowcaseCardNotes text={preview.notes} />
              <span className="showcase-catalog-foot">
                <span>Replace with a note</span>
                <span aria-hidden="true" className="showcase-catalog-arrow">
                  →
                </span>
              </span>
            </div>
            <p aria-live="polite" className="muted showcase-entry-count">
              {content3}
            </p>
          </div>
        </div>

        {Boolean(error) && (
          <p className="showcase-error" role="alert">
            {error}
          </p>
        )}

        <div className="showcase-shell-form-actions">
          {Boolean(onClose) && (
            <button className="button" onClick={onClose} type="button">
              Cancel
            </button>
          )}
          <button
            className="button button-primary"
            disabled={!canSubmit}
            type="submit"
          >
            {content4}
          </button>
        </div>
      </form>
    );
  };

interface ShowcaseCatalogShellFormProps {
  entry?: CatalogEntry | null;
  onAdd?: (entries: CatalogEntry[]) => Promise<void> | void;
  onClose?: () => void;
  parentLabel?: string;
  submitLabel?: string;
}

export { ShowcaseCatalogShellForm };
