/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- Catalog shell form composes the field column, preview column, error banner, and actions. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show, untrack } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
/* jscpd:ignore-end */

interface CatalogShellActionsProperties extends Pick<
  ShowcaseCatalogShellFormProperties,
  "onClose" | "submitLabel"
> {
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
  CatalogShellFormGridSolid = function CatalogShellFormGridSolid(
    properties: CatalogShellFormViewProperties,
  ): JSX.Element {
    return (
      <div class="showcase-shell-form-grid">
        <CatalogFieldsColumn
          catalogs={properties.fields.catalogs}
          denomination={properties.fields.denomination}
          editing={properties.fields.isEditing}
          firstFieldRef={properties.fields.firstFieldReference}
          issueDate={properties.fields.issueDate}
          notes={properties.fields.notes}
          onCatalogsChange={properties.fields.onCatalogsChange}
          onDenominationChange={properties.fields.onDenominationChange}
          onIssueDateChange={properties.fields.onIssueDateChange}
          onNotesChange={properties.fields.onNotesChange}
          onSourceChange={properties.fields.onSourceChange}
          source={properties.fields.source}
        />
        <CatalogPreviewColumn
          editing={properties.fields.isEditing}
          entryCount={properties.fields.entryCount}
          parentLabel={
            properties.properties.parentLabel ?? "this Category or Grouping"
          }
          preview={properties.status.preview}
          previewIdentity={properties.status.previewIdentity}
        />
      </div>
    );
  },
  CatalogShellErrorSolid = function CatalogShellErrorSolid(
    properties: CatalogShellStatusState,
  ): JSX.Element {
    return (
      <Show when={properties.error.length > 0}>
        <p class="showcase-error" role="alert">
          {properties.error}
        </p>
      </Show>
    );
  },
  CatalogShellCancelButtonSolid = function CatalogShellCancelButtonSolid(
    properties: Pick<ShowcaseCatalogShellFormProperties, "onClose">,
  ): JSX.Element {
    return (
      <Show when={properties.onClose !== undefined}>
        <button
          class="button"
          onClick={(): void => {
            properties.onClose?.();
          }}
          type="button"
        >
          Cancel
        </button>
      </Show>
    );
  },
  CatalogShellActionsSolid = function CatalogShellActionsSolid(
    properties: CatalogShellActionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-shell-form-actions">
        <CatalogShellCancelButtonSolid onClose={properties.onClose} />
        <button
          class="button button-primary"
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
  CatalogShellFormViewSolid = function CatalogShellFormViewSolid(
    properties: CatalogShellFormViewProperties,
  ): JSX.Element {
    return (
      <form
        class="showcase-shell-form"
        onSubmit={(event: LockedDOMFormEvent): void => {
          void properties.status.submit(event);
        }}
      >
        <CatalogShellFormGridSolid {...properties} />
        <CatalogShellErrorSolid {...properties.status} />
        <CatalogShellActionsSolid
          canSubmit={properties.status.canSubmit}
          entryCount={properties.fields.entryCount}
          isEditing={properties.fields.isEditing}
          onClose={properties.properties.onClose}
          submitLabel={properties.properties.submitLabel}
        />
      </form>
    );
  },
  ShowcaseCatalogShellForm = function ShowcaseCatalogShellForm(
    properties: ShowcaseCatalogShellFormProperties,
  ): JSX.Element {
    const fields = useCatalogShellFields(untrack(() => properties.entry)),
      status = useCatalogShellStatus(properties, fields);
    return (
      <CatalogShellFormViewSolid
        fields={fields}
        properties={properties}
        status={status}
      />
    );
  };

export default ShowcaseCatalogShellForm;
