import { type JSX, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseCardNotes from "./showcase-card-notes";
import ShowcaseCatalogWell from "./showcase-catalog-well";
import showcaseTreeModule from "../lib/showcase-tree";
import textValue from "../lib/text";

const { catalogEntryCaption, catalogEntryIdentity, normalizeCatalogEntry } =
    showcaseTreeModule,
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
  catalogFieldLabel = function catalogFieldLabel(isEditing: boolean): string {
    if (isEditing) {
      return "Catalog number";
    }
    return "Catalog numbers";
  },
  catalogHelpText = function catalogHelpText(isEditing: boolean): string {
    if (isEditing) {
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
    readonly editing: boolean;
    readonly entryCount: number;
    readonly parentLabel: string;
    readonly previewIdentity: string;
  }): string {
    if (editing) {
      return `Updates ${previewIdentity}.`;
    }
    return `${entryCount} ${placeholderWord(entryCount)} will be added to ${parentLabel}.`;
  },
  resolveSubmitButtonLabel = function resolveSubmitButtonLabel(
    isEditing: boolean,
    entryCount: number,
    submitLabel: string,
  ): string {
    if (isEditing) {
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
  CatalogField = function CatalogField({
    ariaLabel,
    autoFocus = false,
    help,
    inputRef,
    label,
    onChange,
    value,
  }: {
    readonly ariaLabel?: string;
    readonly autoFocus?: boolean;
    readonly help: string;
    readonly inputRef?: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly label: string;
    readonly onChange: (value: string) => void;
    readonly value: string;
  }): JSX.Element {
    return (
      <label className="field-block">
        <span>{label}</span>
        <input
          aria-label={ariaLabel ?? undefined}
          autoFocus={autoFocus}
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            onChange(event.target.value);
          }}
          ref={(element: LockedHTMLInputElement | null): void => {
            if (inputRef !== undefined) {
              Reflect.set(inputRef, "current", element);
            }
          }}
          type="text"
          value={value}
        />
        <small className="field-help">{help}</small>
      </label>
    );
  },
  CatalogNotesField = function CatalogNotesField({
    help,
    label,
    onChange,
    value,
  }: {
    readonly help: string;
    readonly label: string;
    readonly onChange: (value: string) => void;
    readonly value: string;
  }): JSX.Element {
    return (
      <label className="field-block">
        <span>{label}</span>
        <textarea
          aria-label={label}
          onChange={(
            event: LockedReactChangeEvent<LockedHTMLTextAreaElement>,
          ) => {
            onChange(event.target.value);
          }}
          rows={3}
          value={value}
        />
        <small className="field-help">{help}</small>
      </label>
    );
  },
  CatalogEntryRow = function CatalogEntryRow({
    denomination,
    issueDate,
    onDenominationChange,
    onIssueDateChange,
  }: {
    readonly denomination: string;
    readonly issueDate: string;
    readonly onDenominationChange: (value: string) => void;
    readonly onIssueDateChange: (value: string) => void;
  }): JSX.Element {
    return (
      <div className="showcase-entry-row">
        <CatalogField
          ariaLabel="Denomination"
          help="For example, 20 lei."
          label="Denomination"
          onChange={onDenominationChange}
          value={denomination}
        />
        <CatalogField
          ariaLabel="Issue date"
          help="For example, 1877."
          label="Issue date"
          onChange={onIssueDateChange}
          value={issueDate}
        />
      </div>
    );
  },
  CatalogPreviewCard = function CatalogPreviewCard({
    caption,
    notes,
    previewIdentity,
  }: {
    readonly caption: string;
    readonly notes: string;
    readonly previewIdentity: string;
  }): JSX.Element {
    return (
      <div className="showcase-entry-preview-card">
        <ShowcaseCatalogWell identity={previewIdentity} />
        <span className="showcase-card-caption-row">
          <span className="showcase-card-caption">{caption}</span>
        </span>
        <ShowcaseCardNotes text={notes} />
        <span className="showcase-catalog-foot">
          <span>Replace with a note</span>
          <span aria-hidden="true" className="showcase-catalog-arrow">
            →
          </span>
        </span>
      </div>
    );
  },
  CatalogFieldsColumn = function CatalogFieldsColumn({
    catalogs,
    denomination,
    editing,
    firstFieldRef,
    issueDate,
    notes,
    source,
    onCatalogsChange,
    onDenominationChange,
    onIssueDateChange,
    onNotesChange,
    onSourceChange,
  }: {
    readonly catalogs: string;
    readonly denomination: string;
    readonly editing: boolean;
    readonly firstFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly issueDate: string;
    readonly notes: string;
    readonly source: string;
    readonly onCatalogsChange: (value: string) => void;
    readonly onDenominationChange: (value: string) => void;
    readonly onIssueDateChange: (value: string) => void;
    readonly onNotesChange: (value: string) => void;
    readonly onSourceChange: (value: string) => void;
  }): JSX.Element {
    return (
      <div className="showcase-entry-fields">
        <CatalogField
          ariaLabel={catalogFieldLabel(editing)}
          autoFocus
          help={catalogHelpText(editing)}
          inputRef={firstFieldRef}
          label={catalogFieldLabel(editing)}
          onChange={onCatalogsChange}
          value={catalogs}
        />

        <CatalogEntryRow
          denomination={denomination}
          issueDate={issueDate}
          onDenominationChange={onDenominationChange}
          onIssueDateChange={onIssueDateChange}
        />

        <CatalogField
          ariaLabel="Source"
          help="Where the planned card comes from, for example a catalog."
          label="Source (optional)"
          onChange={onSourceChange}
          value={source}
        />

        <CatalogNotesField
          help="Anything to remember while hunting this one down."
          label="Notes"
          onChange={onNotesChange}
          value={notes}
        />
      </div>
    );
  },
  CatalogPreviewColumn = function CatalogPreviewColumn({
    editing,
    entryCount,
    parentLabel,
    preview,
    previewIdentity,
  }: {
    readonly editing: boolean;
    readonly entryCount: number;
    readonly parentLabel: string;
    readonly preview: DomainTypes.CatalogEntry;
    readonly previewIdentity: string;
  }): JSX.Element {
    return (
      <div className="showcase-entry-preview">
        <p className="muted showcase-entry-preview-label">
          Placeholder preview
        </p>
        <CatalogPreviewCard
          caption={catalogEntryCaption({ entry: preview })}
          notes={preview.notes}
          previewIdentity={previewIdentity}
        />
        <p aria-live="polite" className="muted showcase-entry-count">
          {resolveSummaryText({
            editing,
            entryCount,
            parentLabel,
            previewIdentity,
          })}
        </p>
      </div>
    );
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
