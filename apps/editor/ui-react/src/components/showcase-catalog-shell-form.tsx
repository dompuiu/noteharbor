import { type JSX, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import showcaseCatalogShellFieldsModule from "./showcase-catalog-shell-fields";
import showcaseCatalogShellPreviewModule from "./showcase-catalog-shell-preview";
import showcaseTreeModule from "../lib/showcase-tree";
import textValue from "../lib/text";

const { CatalogFieldsColumn } = showcaseCatalogShellFieldsModule,
  { CatalogPreviewColumn, resolveSubmitButtonLabel } =
    showcaseCatalogShellPreviewModule,
  { catalogEntryIdentity, normalizeCatalogEntry } = showcaseTreeModule,
  // Shared by the merged Add dialog and the Edit details dialog. A catalog shell
  // Is only a planned position: catalog metadata and its own reminder, never a
  // Library note. Commas split several shells that share the remaining fields.
  parseCatalogNumbers = function parseCatalogNumbers(
    raw: unknown,
  ): readonly string[] {
    return textValue(raw ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  },
  resolveCatalogNumbers = function resolveCatalogNumbers(
    isEditing: boolean,
    catalogs: string,
  ): readonly string[] {
    if (isEditing) {
      if (catalogs.trim()) {
        return [catalogs.trim()];
      }
      return [];
    }
    return parseCatalogNumbers(catalogs);
  },
  resolveSubmitError = function resolveSubmitError(
    submitError: unknown,
  ): string {
    let value = "";
    if (Error.isError(submitError)) {
      value = submitError.message;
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
    readonly catalogNumbers: readonly string[];
    readonly denomination: string;
    readonly editing: boolean;
    readonly issueDate: string;
    readonly notes: string;
    readonly source: string;
  }): readonly DomainTypes.CatalogEntry[] {
    const details = { denomination, issue_date: issueDate, notes, source };
    if (editing) {
      return [
        normalizeCatalogEntry({
          ...details,
          catalog_number: catalogNumbers[0],
        }),
      ];
    }
    return catalogNumbers.map((catalogNumber) => {
      const returnValue = normalizeCatalogEntry({
        ...details,
        catalog_number: catalogNumber,
      });
      return returnValue;
    });
  },
  submitShellEntries = async function submitShellEntries({
    entries,
    onAdd,
    onClose,
    setBusy,
    setError,
  }: {
    readonly entries: readonly DomainTypes.CatalogEntry[];
    readonly onAdd:
      | ((entries: readonly DomainTypes.CatalogEntry[]) => Promise<void> | void)
      | undefined;
    readonly onClose: (() => void) | undefined;
    readonly setBusy: (isBusy: boolean) => void;
    readonly setError: (message: string) => void;
  }): Promise<void> {
    setBusy(true);
    setError("");

    const add = onAdd ?? ((): void => {}),
      close = onClose ?? ((): void => {});

    try {
      await add(entries);
      close();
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
  }: ShowcaseCatalogShellFormProperties): JSX.Element {
    const isEditing = entry !== undefined,
      [catalogs, setCatalogs] = useState(entry?.catalog_number ?? ""),
      [denomination, setDenomination] = useState(entry?.denomination ?? ""),
      [issueDate, setIssueDate] = useState(entry?.issue_date ?? ""),
      [source, setSource] = useState(entry?.source ?? ""),
      [notes, setNotes] = useState(entry?.notes ?? ""),
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      firstFieldReference = useRef<HTMLInputElement | null>(null),
      catalogNumbers = resolveCatalogNumbers(isEditing, catalogs),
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
      submit = async function submit(
        event: LockedReactFormEvent<LockedHTMLFormElement>,
      ): Promise<void> {
        event.preventDefault();

        if (!canSubmit) {
          return;
        }

        await submitShellEntries({
          entries: buildShellEntries({
            catalogNumbers,
            denomination,
            editing: isEditing,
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
      <form
        className="showcase-shell-form"
        onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
          void submit(event);
        }}
      >
        <div className="showcase-shell-form-grid">
          <CatalogFieldsColumn
            catalogs={catalogs}
            denomination={denomination}
            editing={isEditing}
            firstFieldRef={firstFieldReference}
            issueDate={issueDate}
            notes={notes}
            source={source}
            onCatalogsChange={setCatalogs}
            onDenominationChange={setDenomination}
            onIssueDateChange={setIssueDate}
            onNotesChange={setNotes}
            onSourceChange={setSource}
          />

          <CatalogPreviewColumn
            editing={isEditing}
            entryCount={entryCount}
            parentLabel={parentLabel}
            preview={preview}
            previewIdentity={previewIdentity}
          />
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
            {resolveSubmitButtonLabel(isEditing, entryCount, submitLabel)}
          </button>
        </div>
      </form>
    );
  };

interface ShowcaseCatalogShellFormProperties {
  readonly entry?: DomainTypes.CatalogEntry;
  readonly onAdd?: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onClose?: () => void;
  readonly parentLabel?: string;
  readonly submitLabel?: string;
}

export default ShowcaseCatalogShellForm;
