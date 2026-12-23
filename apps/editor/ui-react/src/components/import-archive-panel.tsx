import type ImportArchivePanelTypes from "./import-archive-panel-types";
import type { JSX } from "react";
import importArchivePanelPartsModule from "./import-archive-panel-parts";

type ImportArchivePanelProperties =
  ImportArchivePanelTypes["importArchivePanelProperties"];

const { ImportActions, ImportCardHeader, ImportDropzone, ImportModeField } =
    importArchivePanelPartsModule,
  ImportArchivePanel = function ImportArchivePanel({
    busy,
    transfer,
  }: ImportArchivePanelProperties): JSX.Element {
    const {
        archiveSource,
        importMode,
        setImportMode,
        submitImport,
        submittingArchive,
      } = transfer,
      frozen = busy || submittingArchive;

    return (
      <form
        className="import-card"
        onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
          void submitImport(event);
        }}
      >
        <ImportCardHeader />

        <ImportModeField
          frozen={frozen}
          importMode={importMode}
          setImportMode={setImportMode}
        />

        <div className="field-block">
          <span>Archive file</span>
          <ImportDropzone transfer={transfer} />
          <ImportActions busy={busy} transfer={transfer} />
        </div>

        <div className="import-card-footer">
          <p className="import-footnote">
            If the import fails, nothing changes. The archive is checked before
            it is applied.
          </p>
          <button
            className="button button-primary"
            disabled={submittingArchive || busy || !archiveSource}
            type="submit"
          >
            Import archive
          </button>
        </div>
      </form>
    );
  };

export default ImportArchivePanel;
