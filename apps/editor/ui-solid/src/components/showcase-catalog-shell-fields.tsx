/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- Catalog shell fields keep the primary placeholder input, entry details, source, and notes together. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";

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

const catalogFieldLabelSolid = function catalogFieldLabelSolid(
    /* jscpd:ignore-end */
    isEditing: boolean,
  ): string {
    if (isEditing) {
      return "Catalog number";
    }
    return "Catalog numbers";
  },
  catalogHelpTextSolid = function catalogHelpTextSolid(
    isEditing: boolean,
  ): string {
    if (isEditing) {
      return "The catalog value this placeholder holds, for example 22a.";
    }
    return "One placeholder per catalog value, separated by commas: 22a, 22b, 22c.";
  },
  CatalogFieldSolid = function CatalogFieldSolid(
    properties: CatalogFieldProperties,
  ): JSX.Element {
    return (
      <label class="field-block">
        <span>{properties.label}</span>
        <input
          aria-label={properties.ariaLabel}
          autofocus={properties.autoFocus ?? false}
          onInput={(event: LockedDOMInputElementEvent): void => {
            properties.onChange(event.currentTarget.value);
          }}
          ref={(element: LockedHTMLInputElement | null): void => {
            if (properties.inputRef !== undefined) {
              Reflect.set(properties.inputRef, "current", element);
            }
          }}
          type="text"
          value={properties.value}
        />
        <small class="field-help">{properties.help}</small>
      </label>
    );
  },
  CatalogNotesFieldSolid = function CatalogNotesFieldSolid(
    properties: CatalogNotesFieldProperties,
  ): JSX.Element {
    return (
      <label class="field-block">
        <span>{properties.label}</span>
        <textarea
          aria-label={properties.label}
          onInput={(
            event: LockedDOMInputFieldEvent<LockedHTMLTextAreaElement>,
          ): void => {
            properties.onChange(event.currentTarget.value);
          }}
          rows={3}
          value={properties.value}
        />
        <small class="field-help">{properties.help}</small>
      </label>
    );
  },
  DenominationTitleFieldSolid = function DenominationTitleFieldSolid(
    properties: Pick<
      CatalogEntryRowProperties,
      "denomination" | "onDenominationChange"
    >,
  ): JSX.Element {
    return (
      <CatalogFieldSolid
        ariaLabel="Denomination"
        help="For example, 20 lei."
        label="Denomination"
        onChange={properties.onDenominationChange}
        value={properties.denomination}
      />
    );
  },
  IssueDateTitleFieldSolid = function IssueDateTitleFieldSolid(
    properties: Pick<
      CatalogEntryRowProperties,
      "issueDate" | "onIssueDateChange"
    >,
  ): JSX.Element {
    return (
      <CatalogFieldSolid
        ariaLabel="Issue date"
        help="For example, 1877."
        label="Issue date"
        onChange={properties.onIssueDateChange}
        value={properties.issueDate}
      />
    );
  },
  CatalogEntryRowSolid = function CatalogEntryRowSolid(
    properties: CatalogEntryRowProperties,
  ): JSX.Element {
    return (
      <div class="showcase-entry-row">
        <DenominationTitleFieldSolid
          denomination={properties.denomination}
          onDenominationChange={properties.onDenominationChange}
        />
        <IssueDateTitleFieldSolid
          issueDate={properties.issueDate}
          onIssueDateChange={properties.onIssueDateChange}
        />
      </div>
    );
  },
  CatalogPrimaryFieldSolid = function CatalogPrimaryFieldSolid(
    properties: Pick<
      CatalogFieldsColumnProperties,
      "catalogs" | "editing" | "firstFieldRef" | "onCatalogsChange"
    >,
  ): JSX.Element {
    return (
      <CatalogFieldSolid
        ariaLabel={catalogFieldLabelSolid(properties.editing)}
        autoFocus
        help={catalogHelpTextSolid(properties.editing)}
        inputRef={properties.firstFieldRef}
        label={catalogFieldLabelSolid(properties.editing)}
        onChange={properties.onCatalogsChange}
        value={properties.catalogs}
      />
    );
  },
  CatalogSourceFieldSolid = function CatalogSourceFieldSolid(
    properties: Pick<
      CatalogFieldsColumnProperties,
      "source" | "onSourceChange"
    >,
  ): JSX.Element {
    return (
      <CatalogFieldSolid
        ariaLabel="Source"
        help="Where the planned card comes from, for example a catalog."
        label="Source (optional)"
        onChange={properties.onSourceChange}
        value={properties.source}
      />
    );
  },
  CatalogNotesFieldSectionSolid = function CatalogNotesFieldSectionSolid(
    properties: Pick<CatalogFieldsColumnProperties, "notes" | "onNotesChange">,
  ): JSX.Element {
    return (
      <CatalogNotesFieldSolid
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
      <div class="showcase-entry-fields">
        <CatalogPrimaryFieldSolid
          catalogs={properties.catalogs}
          editing={properties.editing}
          firstFieldRef={properties.firstFieldRef}
          onCatalogsChange={properties.onCatalogsChange}
        />
        <CatalogEntryRowSolid
          denomination={properties.denomination}
          issueDate={properties.issueDate}
          onDenominationChange={properties.onDenominationChange}
          onIssueDateChange={properties.onIssueDateChange}
        />
        <CatalogSourceFieldSolid
          onSourceChange={properties.onSourceChange}
          source={properties.source}
        />
        <CatalogNotesFieldSectionSolid
          notes={properties.notes}
          onNotesChange={properties.onNotesChange}
        />
      </div>
    );
  },
  showcaseCatalogShellFieldsModuleSolid = {
    CatalogFieldsColumn,
  };

export default showcaseCatalogShellFieldsModuleSolid;
