import type { JSX } from "react";

const catalogFieldLabel = function catalogFieldLabel(
    isEditing: boolean,
  ): string {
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
  showcaseCatalogShellFieldsModule = {
    CatalogFieldsColumn,
  };

export default showcaseCatalogShellFieldsModule;
