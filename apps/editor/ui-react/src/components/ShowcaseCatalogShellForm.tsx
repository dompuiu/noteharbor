import type { ComponentType, FormEvent } from "react";
import { useRef, useState } from "react";
import type { CatalogEntry } from "../types/domain";
import ShowcaseCardNotes from "./ShowcaseCardNotes";
import ShowcaseCatalogWell from "./ShowcaseCatalogWell";
import showcaseTreeModule from "../lib/showcaseTree";
import textValue from "../lib/text";

let { catalogEntryCaption, catalogEntryIdentity, normalizeCatalogEntry } =
  showcaseTreeModule;

// ShowcaseCatalogWell is still untyped; the form passes it the preview's
// Identity and the card grid passes no identity.
const ShowcaseCatalogWellView =
    ShowcaseCatalogWell as unknown as ComponentType<{
      identity?: string;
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
  resolveCatalogNumbers = function resolveCatalogNumbers(
    editing: boolean,
    catalogs: string,
  ): string[] {
    if (editing) {
      if (catalogs.trim()) {
        return [catalogs.trim()];
      }
      return [];
    }
    return parseCatalogNumbers(catalogs);
  },
  catalogFieldLabel = function catalogFieldLabel(editing: boolean): string {
    if (editing) {
      return "Catalog number";
    }
    return "Catalog numbers";
  },
  catalogHelpText = function catalogHelpText(editing: boolean): string {
    if (editing) {
      return "The catalog value this placeholder holds, for example 22a.";
    }
    return "One placeholder per catalog value, separated by commas: 22a, 22b, 22c.";
  },
  placeholderWord = function placeholderWord(count: number): string {
    if (count === 1) {
      return "placeholder";
    }
    return "placeholders";
  },
  resolveSummaryText = function resolveSummaryText({
    editing,
    entryCount,
    parentLabel,
    previewIdentity,
  }: {
    editing: boolean;
    entryCount: number;
    parentLabel: string;
    previewIdentity: string;
  }): string {
    if (editing) {
      return `Updates ${previewIdentity}.`;
    }
    return `${entryCount} ${placeholderWord(entryCount)} will be added to ${parentLabel}.`;
  },
  resolveSubmitButtonLabel = function resolveSubmitButtonLabel(
    editing: boolean,
    entryCount: number,
    submitLabel: string,
  ): string {
    if (editing) {
      return "Save details";
    }
    if (entryCount) {
      return `Add ${entryCount} ${placeholderWord(entryCount)}`;
    }
    return submitLabel;
  },
  resolveSubmitError = function resolveSubmitError(
    submitError: unknown,
  ): string {
    let value;
    if (submitError instanceof Error) {
      value = submitError.message;
    } else {
      value = "";
    }
    return value || "Could not add the placeholders.";
  },
  buildShellEntries = function buildShellEntries({
    catalogNumbers,
    denomination,
    editing,
    issueDate,
    notes,
    source,
  }: {
    catalogNumbers: string[];
    denomination: string;
    editing: boolean;
    issueDate: string;
    notes: string;
    source: string;
  }): CatalogEntry[] {
    const details = { denomination, issue_date: issueDate, notes, source };
    if (editing) {
      return [
        normalizeCatalogEntry({
          ...details,
          catalog_number: catalogNumbers[0],
        }),
      ];
    }
    return catalogNumbers.map((catalogNumber) =>
      normalizeCatalogEntry({
        ...details,
        catalog_number: catalogNumber,
      }),
    );
  },
  submitShellEntries = async function submitShellEntries({
    entries,
    onAdd,
    onClose,
    setBusy,
    setError,
  }: {
    entries: CatalogEntry[];
    onAdd: ((entries: CatalogEntry[]) => Promise<void> | void) | undefined;
    onClose: (() => void) | undefined;
    setBusy: (busy: boolean) => void;
    setError: (message: string) => void;
  }) {
    setBusy(true);
    setError("");

    try {
      await onAdd?.(entries);
      onClose?.();
    } catch (submitError) {
      setError(resolveSubmitError(submitError));
      setBusy(false);
    }
  },
  ShowcaseCatalogShellForm = function ShowcaseCatalogShellForm({
    entry,
    onAdd,
    onClose,
    parentLabel = "this Category or Grouping",
    submitLabel = "Add placeholders",
  }: ShowcaseCatalogShellFormProps) {
    const editing = entry != undefined,
      [catalogs, setCatalogs] = useState(entry?.catalog_number ?? ""),
      [denomination, setDenomination] = useState(entry?.denomination ?? ""),
      [issueDate, setIssueDate] = useState(entry?.issue_date ?? ""),
      [source, setSource] = useState(entry?.source ?? ""),
      [notes, setNotes] = useState(entry?.notes ?? ""),
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      firstFieldRef = useRef<HTMLInputElement | null>(null),
      catalogNumbers = resolveCatalogNumbers(editing, catalogs),
      entryCount = catalogNumbers.length,
      preview = normalizeCatalogEntry({
        catalog_number: catalogNumbers[0] ?? "",
        denomination,
        issue_date: issueDate,
        notes,
        source,
      }),
      previewIdentity = catalogEntryIdentity(preview),
      canSubmit = entryCount > 0 && !busy,
      submit = async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!canSubmit) {
          return;
        }

        await submitShellEntries({
          entries: buildShellEntries({
            catalogNumbers,
            denomination,
            editing,
            issueDate,
            notes,
            source,
          }),
          onAdd,
          onClose,
          setBusy,
          setError,
        });
      };
    return (
      <form className="showcase-shell-form" onSubmit={submit}>
        <div className="showcase-shell-form-grid">
          <div className="showcase-entry-fields">
            <label className="field-block">
              <span>{catalogFieldLabel(editing)}</span>
              <input
                aria-label={catalogFieldLabel(editing)}
                autoFocus
                onChange={(event) => setCatalogs(event.target.value)}
                ref={firstFieldRef}
                type="text"
                value={catalogs}
              />
              <small className="field-help">{catalogHelpText(editing)}</small>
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
              {resolveSummaryText({
                editing,
                entryCount,
                parentLabel,
                previewIdentity,
              })}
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
            {resolveSubmitButtonLabel(editing, entryCount, submitLabel)}
          </button>
        </div>
      </form>
    );
  };

interface ShowcaseCatalogShellFormProps {
  entry?: CatalogEntry;
  onAdd?: (entries: CatalogEntry[]) => Promise<void> | void;
  onClose?: () => void;
  parentLabel?: string;
  submitLabel?: string;
}

export default ShowcaseCatalogShellForm;
