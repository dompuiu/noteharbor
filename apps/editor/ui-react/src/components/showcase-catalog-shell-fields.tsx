"use no memo";

import type { ComponentProps, JSX } from "react";

interface CatalogFieldProperties {
  readonly ariaLabel?: string;
  readonly autoFocus?: boolean;
  readonly help: string;
  readonly inputRef?: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly value: string;
}

interface CatalogNotesFieldProperties {
  readonly help: string;
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly value: string;
}

interface CatalogEntryRowProperties {
  readonly denomination: string;
  readonly issueDate: string;
  readonly onDenominationChange: (value: string) => void;
  readonly onIssueDateChange: (value: string) => void;
}

interface CatalogFieldsColumnProperties {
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
}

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
  createCatalogInputChangeHandler = function createCatalogInputChangeHandler(
    onChange: (value: string) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleCatalogInputChange(event): void {
      onChange(event.target.value);
    };
  },
  createCatalogTextareaChangeHandler =
    function createCatalogTextareaChangeHandler(
      onChange: (value: string) => void,
    ): (event: LockedReactChangeEvent<LockedHTMLTextAreaElement>) => void {
      return function handleCatalogTextareaChange(event): void {
        onChange(event.target.value);
      };
    },
  createCatalogInputReferenceSetter =
    function createCatalogInputReferenceSetter(
      inputReference:
        | LockedReferenceObject<LockedHTMLInputElement | null>
        | undefined,
    ): (element: LockedHTMLInputElement | null) => void {
      return function setCatalogInputReference(element): void {
        if (inputReference !== undefined) {
          Reflect.set(inputReference, "current", element);
        }
      };
    },
  buildCatalogInputProperties = function buildCatalogInputProperties(
    properties: CatalogFieldProperties,
  ): ComponentProps<"input"> {
    return {
      "aria-label": properties.ariaLabel ?? undefined,
      autoFocus: properties.autoFocus ?? false,
      onChange: createCatalogInputChangeHandler(properties.onChange),
      ref: createCatalogInputReferenceSetter(properties.inputRef),
      type: "text",
      value: properties.value,
    };
  },
  buildCatalogTextareaProperties = function buildCatalogTextareaProperties(
    properties: CatalogNotesFieldProperties,
  ): ComponentProps<"textarea"> {
    return {
      "aria-label": properties.label,
      onChange: createCatalogTextareaChangeHandler(properties.onChange),
      rows: 3,
      value: properties.value,
    };
  },
  CatalogField = function CatalogField(
    properties: CatalogFieldProperties,
  ): JSX.Element {
    return (
      <label className="field-block">
        <span>{properties.label}</span>
        <input {...buildCatalogInputProperties(properties)} />
        <small className="field-help">{properties.help}</small>
      </label>
    );
  },
  CatalogNotesField = function CatalogNotesField(
    properties: CatalogNotesFieldProperties,
  ): JSX.Element {
    return (
      <label className="field-block">
        <span>{properties.label}</span>
        <textarea {...buildCatalogTextareaProperties(properties)} />
        <small className="field-help">{properties.help}</small>
      </label>
    );
  },
  DenominationTitleField = function DenominationTitleField(
    properties: CatalogEntryRowProperties,
  ): JSX.Element {
    return (
      <CatalogField
        ariaLabel="Denomination"
        help="For example, 20 lei."
        label="Denomination"
        onChange={properties.onDenominationChange}
        value={properties.denomination}
      />
    );
  },
  IssueDateTitleField = function IssueDateTitleField(
    properties: CatalogEntryRowProperties,
  ): JSX.Element {
    return (
      <CatalogField
        ariaLabel="Issue date"
        help="For example, 1877."
        label="Issue date"
        onChange={properties.onIssueDateChange}
        value={properties.issueDate}
      />
    );
  },
  CatalogEntryRow = function CatalogEntryRow(
    properties: CatalogEntryRowProperties,
  ): JSX.Element {
    return (
      <div className="showcase-entry-row">
        <DenominationTitleField {...properties} />
        <IssueDateTitleField {...properties} />
      </div>
    );
  },
  CatalogPrimaryField = function CatalogPrimaryField(
    properties: CatalogFieldsColumnProperties,
  ): JSX.Element {
    return (
      <CatalogField
        ariaLabel={catalogFieldLabel(properties.editing)}
        autoFocus
        help={catalogHelpText(properties.editing)}
        inputRef={properties.firstFieldRef}
        label={catalogFieldLabel(properties.editing)}
        onChange={properties.onCatalogsChange}
        value={properties.catalogs}
      />
    );
  },
  CatalogSourceField = function CatalogSourceField(
    properties: CatalogFieldsColumnProperties,
  ): JSX.Element {
    return (
      <CatalogField
        ariaLabel="Source"
        help="Where the planned card comes from, for example a catalog."
        label="Source (optional)"
        onChange={properties.onSourceChange}
        value={properties.source}
      />
    );
  },
  CatalogNotesFieldSection = function CatalogNotesFieldSection(
    properties: CatalogFieldsColumnProperties,
  ): JSX.Element {
    return (
      <CatalogNotesField
        help="Anything to remember while hunting this one down."
        label="Notes"
        onChange={properties.onNotesChange}
        value={properties.notes}
      />
    );
  },
  CatalogFieldsColumn = function CatalogFieldsColumn(
    properties: CatalogFieldsColumnProperties,
  ): JSX.Element {
    return (
      <div className="showcase-entry-fields">
        <CatalogPrimaryField {...properties} />
        <CatalogEntryRow
          denomination={properties.denomination}
          issueDate={properties.issueDate}
          onDenominationChange={properties.onDenominationChange}
          onIssueDateChange={properties.onIssueDateChange}
        />
        <CatalogSourceField {...properties} />
        <CatalogNotesFieldSection {...properties} />
      </div>
    );
  },
  showcaseCatalogShellFieldsModule = {
    CatalogFieldsColumn,
  };

export default showcaseCatalogShellFieldsModule;
