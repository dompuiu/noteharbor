"use no memo";

import type { ComponentProps, JSX } from "react";
import type ImportArchivePanelTypes from "./import-archive-panel-types";
import importArchivePanelPartsModule from "./import-archive-panel-parts";

type ImportArchivePanelProperties =
  ImportArchivePanelTypes["importArchivePanelProperties"];
type ImportPanelTransfer = ImportArchivePanelTypes["importPanelTransfer"];

interface ImportArchiveBodyProperties {
  readonly busy: boolean;
  readonly frozen: boolean;
  readonly transfer: ImportPanelTransfer;
}

type ImportFormFooterProperties = Pick<ComponentProps<"button">, "disabled"> & {
  readonly transfer: ImportPanelTransfer;
};

const { ImportActions, ImportCardHeader, ImportDropzone, ImportModeField } =
    importArchivePanelPartsModule,
  createImportSubmitHandler = function createImportSubmitHandler(
    submitImport: ImportPanelTransfer["submitImport"],
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return function handleImportSubmit(
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ): void {
      void submitImport(event);
    };
  },
  ImportSubmitButton = function ImportSubmitButton(
    properties: ImportFormFooterProperties,
  ): JSX.Element {
    const disabled =
      properties.transfer.submittingArchive ||
      properties.disabled === true ||
      !properties.transfer.archiveSource;
    return (
      <button
        className="button button-primary"
        disabled={disabled}
        type="submit"
      >
        Import archive
      </button>
    );
  },
  ImportFormFooter = function ImportFormFooter({
    busy,
    transfer,
  }: {
    readonly busy: boolean;
    readonly transfer: ImportPanelTransfer;
  }): JSX.Element {
    return (
      <div className="import-card-footer">
        <p className="import-footnote">
          If the import fails, nothing changes. The archive is checked before it
          is applied.
        </p>
        <ImportSubmitButton disabled={busy} transfer={transfer} />
      </div>
    );
  },
  ImportArchiveBody = function ImportArchiveBody(
    properties: ImportArchiveBodyProperties,
  ): JSX.Element {
    const { transfer } = properties;
    return (
      <>
        <ImportModeField
          frozen={properties.frozen}
          importMode={transfer.importMode}
          setImportMode={transfer.setImportMode}
        />
        <div className="field-block">
          <span>Archive file</span>
          <ImportDropzone transfer={transfer} />
          <ImportActions busy={properties.busy} transfer={transfer} />
        </div>
        <ImportFormFooter busy={properties.busy} transfer={transfer} />
      </>
    );
  },
  ImportArchivePanel = function ImportArchivePanel(
    properties: ImportArchivePanelProperties,
  ): JSX.Element {
    const frozen = properties.busy || properties.transfer.submittingArchive;
    return (
      <form
        className="import-card"
        onSubmit={createImportSubmitHandler(properties.transfer.submitImport)}
      >
        <ImportCardHeader />
        <ImportArchiveBody
          busy={properties.busy}
          frozen={frozen}
          transfer={properties.transfer}
        />
      </form>
    );
  };

export default ImportArchivePanel;
