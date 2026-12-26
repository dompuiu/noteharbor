"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import showcaseCatalogShellFieldsModule from "./showcase-catalog-shell-fields";
import showcaseCatalogShellFormStateModule from "./showcase-catalog-shell-form-state";
import showcaseCatalogShellPreviewModule from "./showcase-catalog-shell-preview";

interface ShowcaseCatalogShellFormProperties {
  readonly entry?: DomainTypes.CatalogEntry;
  readonly onAdd?: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onClose?: () => void;
  readonly parentLabel?: string;
  readonly submitLabel?: string;
}

type CatalogShellFieldsState = ReturnType<
  typeof showcaseCatalogShellFormStateModule.useCatalogShellFields
>;
type CatalogShellStatusState = ReturnType<
  typeof showcaseCatalogShellFormStateModule.useCatalogShellStatus
>;

type FieldsColumnProperties = ComponentProps<
  typeof showcaseCatalogShellFieldsModule.CatalogFieldsColumn
>;
type PreviewColumnProperties = ComponentProps<
  typeof showcaseCatalogShellPreviewModule.CatalogPreviewColumn
>;

interface CatalogShellActionsProperties extends ShowcaseCatalogShellFormProperties {
  readonly canSubmit: boolean;
  readonly entryCount: number;
  readonly isEditing: boolean;
}

interface CatalogShellFormViewProperties {
  readonly fields: CatalogShellFieldsState;
  readonly properties: ShowcaseCatalogShellFormProperties;
  readonly status: CatalogShellStatusState;
}

const { CatalogFieldsColumn } = showcaseCatalogShellFieldsModule,
  { CatalogPreviewColumn, resolveSubmitButtonLabel } =
    showcaseCatalogShellPreviewModule,
  { useCatalogShellFields, useCatalogShellStatus } =
    showcaseCatalogShellFormStateModule,
  buildFieldsColumnProperties = function buildFieldsColumnProperties(
    fields: CatalogShellFieldsState,
  ): FieldsColumnProperties {
    return {
      catalogs: fields.catalogs,
      denomination: fields.denomination,
      editing: fields.isEditing,
      firstFieldRef: fields.firstFieldReference,
      issueDate: fields.issueDate,
      notes: fields.notes,
      onCatalogsChange: fields.onCatalogsChange,
      onDenominationChange: fields.onDenominationChange,
      onIssueDateChange: fields.onIssueDateChange,
      onNotesChange: fields.onNotesChange,
      onSourceChange: fields.onSourceChange,
      source: fields.source,
    };
  },
  buildPreviewColumnProperties = function buildPreviewColumnProperties(
    viewProperties: CatalogShellFormViewProperties,
  ): PreviewColumnProperties {
    const { fields, properties, status } = viewProperties;
    return {
      editing: fields.isEditing,
      entryCount: fields.entryCount,
      parentLabel: properties.parentLabel ?? "this Category or Grouping",
      preview: status.preview,
      previewIdentity: status.previewIdentity,
    };
  },
  buildActionsProperties = function buildActionsProperties(
    viewProperties: CatalogShellFormViewProperties,
  ): CatalogShellActionsProperties {
    return {
      ...viewProperties.properties,
      canSubmit: viewProperties.status.canSubmit,
      entryCount: viewProperties.fields.entryCount,
      isEditing: viewProperties.fields.isEditing,
    };
  },
  CatalogShellFormGrid = function CatalogShellFormGrid(
    properties: CatalogShellFormViewProperties,
  ): JSX.Element {
    return (
      <div className="showcase-shell-form-grid">
        <CatalogFieldsColumn
          {...buildFieldsColumnProperties(properties.fields)}
        />
        <CatalogPreviewColumn {...buildPreviewColumnProperties(properties)} />
      </div>
    );
  },
  CatalogShellError = function CatalogShellError(
    properties: CatalogShellStatusState,
  ): JSX.Element | undefined {
    if (properties.error.length === 0) {
      return undefined;
    }
    return (
      <p className="showcase-error" role="alert">
        {properties.error}
      </p>
    );
  },
  CatalogShellCancelButton = function CatalogShellCancelButton(
    properties: ShowcaseCatalogShellFormProperties,
  ): JSX.Element | undefined {
    if (properties.onClose === undefined) {
      return undefined;
    }
    return (
      <button className="button" onClick={properties.onClose} type="button">
        Cancel
      </button>
    );
  },
  CatalogShellActions = function CatalogShellActions(
    properties: CatalogShellActionsProperties,
  ): JSX.Element {
    return (
      <div className="showcase-shell-form-actions">
        <CatalogShellCancelButton {...properties} />
        <button
          className="button button-primary"
          disabled={!properties.canSubmit}
          type="submit"
        >
          {resolveSubmitButtonLabel(
            properties.isEditing,
            properties.entryCount,
            properties.submitLabel ?? "Add placeholders",
          )}
        </button>
      </div>
    );
  },
  createFormSubmitHandler = function createFormSubmitHandler(
    submit: CatalogShellStatusState["submit"],
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return function handleFormSubmit(event): void {
      void submit(event);
    };
  },
  CatalogShellFormView = function CatalogShellFormView(
    properties: CatalogShellFormViewProperties,
  ): JSX.Element {
    return (
      <form
        className="showcase-shell-form"
        onSubmit={createFormSubmitHandler(properties.status.submit)}
      >
        <CatalogShellFormGrid {...properties} />
        <CatalogShellError {...properties.status} />
        <CatalogShellActions {...buildActionsProperties(properties)} />
      </form>
    );
  },
  ShowcaseCatalogShellForm = function ShowcaseCatalogShellForm(
    properties: ShowcaseCatalogShellFormProperties,
  ): JSX.Element {
    const fields = useCatalogShellFields(properties.entry),
      status = useCatalogShellStatus(properties, fields);
    return (
      <CatalogShellFormView
        fields={fields}
        properties={properties}
        status={status}
      />
    );
  };

export default ShowcaseCatalogShellForm;
