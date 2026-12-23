import type { JSX } from "react";
import archiveFilesModule from "../lib/archive-files";
import archiveGlyphsModule from "./archive-glyphs";
import type useArchiveImport from "../lib/use-archive-import";

type ArchiveImportController = ReturnType<typeof useArchiveImport>;

interface ImportDropzoneTransfer {
  readonly archiveDropActive: boolean;
  readonly archiveSource: LockedFile | undefined;
  readonly dropHandlers: {
    readonly onBlur: () => void;
    readonly onDragEnter: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onDragLeave: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onDragOver: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onDrop: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onFocus: () => void;
  };
  readonly openFilePicker: () => void;
}

interface ImportActionsTransfer {
  readonly archiveInputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly archiveSource: LockedFile | undefined;
  readonly clearArchive: () => void;
  readonly handlePickerChange: (
    event: LockedReactFormEvent<LockedHTMLInputElement>,
  ) => void;
  readonly openFilePicker: () => void;
}

interface ImportPanelTransfer
  extends ImportDropzoneTransfer, ImportActionsTransfer {
  readonly importMode: string;
  readonly setImportMode: ArchiveImportController["setImportMode"];
  readonly submitImport: ArchiveImportController["submitImport"];
  readonly submittingArchive: boolean;
}

interface ImportArchivePanelProperties {
  readonly busy: boolean;
  readonly transfer: ImportPanelTransfer;
}

// The import card: the mode choice, the drop zone and the archive picker.
// `busy` is the server's own operation state, which freezes every control;
// The panel's own `submittingArchive` freezes the same controls during the
// Upload.
const { ArchiveGlyph, ImportGlyph } = archiveGlyphsModule,
  { formatFileSize } = archiveFilesModule,
  resolveDropzoneClassName = function resolveDropzoneClassName(
    isArchiveDropActive: boolean,
    archiveSource: LockedFile | undefined,
  ): string {
    let elementClass = "";
    if (isArchiveDropActive) {
      elementClass += " image-dropzone--active";
    }
    if (archiveSource !== undefined) {
      elementClass += " import-dropzone--filled";
    }
    return elementClass;
  },
  resolveDropzoneHelp = function resolveDropzoneHelp(
    archiveSource: LockedFile | undefined,
    archiveSize: string,
  ): string {
    if (archiveSource === undefined) {
      return "or choose a file from your computer";
    }
    if (archiveSize.length > 0) {
      return `${archiveSize} · ready to import`;
    }
    return "ready to import";
  },
  resolveDropzoneFileName = function resolveDropzoneFileName(
    fileName: string | undefined,
  ): string {
    if (fileName !== undefined && fileName.length > 0) {
      return fileName;
    }
    return "Drop a .zip archive here";
  },
  isDragEvent = function isDragEvent(
    value: unknown,
  ): value is LockedReactDragEvent<LockedHTMLDivElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  toDragHandler = function toDragHandler(
    handler: (event: LockedReactDragEvent<LockedHTMLDivElement>) => void,
  ): (event: unknown) => void {
    return function handleDragEvent(event: unknown): void {
      if (isDragEvent(event)) {
        handler(event);
      }
    };
  },
  ImportModeOption = function ImportModeOption({
    checked,
    description,
    disabled,
    label,
    onChange,
    value,
  }: {
    readonly checked: boolean;
    readonly description: string;
    readonly disabled: boolean;
    readonly label: string;
    readonly onChange: () => void;
    readonly value: string;
  }): JSX.Element {
    return (
      <label className="import-mode-option">
        <input
          aria-label={label}
          checked={checked}
          disabled={disabled}
          name="import-mode"
          onChange={onChange}
          type="radio"
          value={value}
        />
        <span className="import-mode-copy">
          <strong>{label}</strong>
          <span>{description}</span>
        </span>
      </label>
    );
  },
  ImportDropzoneContent = function ImportDropzoneContent({
    fileName,
    help,
  }: {
    readonly fileName: string | undefined;
    readonly help: string;
  }): JSX.Element {
    return (
      <div className="import-dropzone-content">
        <span className="import-dropzone-glyph" aria-hidden="true">
          <ArchiveGlyph />
        </span>
        <strong>{resolveDropzoneFileName(fileName)}</strong>
        <p className="import-dropzone-help">{help}</p>
      </div>
    );
  },
  ImportCardHeader = function ImportCardHeader(): JSX.Element {
    return (
      <div className="import-card-head">
        <span className="import-card-glyph" aria-hidden="true">
          <ImportGlyph />
        </span>
        <div className="import-card-copy">
          <p className="eyebrow">Bring data in</p>
          <h2>Import an archive</h2>
          <p>Restore a backup or move a catalog between machines.</p>
        </div>
      </div>
    );
  },
  ImportModeField = function ImportModeField({
    frozen,
    importMode,
    setImportMode,
  }: {
    readonly frozen: boolean;
    readonly importMode: string;
    readonly setImportMode: ArchiveImportController["setImportMode"];
  }): JSX.Element {
    return (
      <div className="field-block">
        <span>How to apply it</span>
        <div
          className="import-mode-grid"
          role="radiogroup"
          aria-label="Import mode"
        >
          <ImportModeOption
            checked={importMode === "replace"}
            description="The archive becomes the catalog. Whatever it does not contain is deleted."
            disabled={frozen}
            label="Replace everything"
            onChange={() => {
              setImportMode("replace");
            }}
            value="replace"
          />
          <ImportModeOption
            checked={importMode === "merge"}
            description="Collections named in the archive are rebuilt; everything else stays as it is."
            disabled={frozen}
            label="Merge by name"
            onChange={() => {
              setImportMode("merge");
            }}
            value="merge"
          />
        </div>
      </div>
    );
  },
  ImportDropzone = function ImportDropzone({
    transfer,
  }: {
    readonly transfer: ImportDropzoneTransfer;
  }): JSX.Element {
    const { archiveDropActive, archiveSource, dropHandlers, openFilePicker } =
        transfer,
      archiveSize = formatFileSize(archiveSource?.size),
      dropzoneClassName = resolveDropzoneClassName(
        archiveDropActive,
        archiveSource,
      ),
      dropzoneHelp = resolveDropzoneHelp(archiveSource, archiveSize);
    return (
      <div
        className={`image-dropzone import-dropzone${dropzoneClassName}`}
        onClick={openFilePicker}
        onDragEnter={toDragHandler(dropHandlers.onDragEnter)}
        onDragLeave={toDragHandler(dropHandlers.onDragLeave)}
        onDragOver={toDragHandler(dropHandlers.onDragOver)}
        onDrop={toDragHandler(dropHandlers.onDrop)}
        onFocus={dropHandlers.onFocus}
        onBlur={dropHandlers.onBlur}
        onKeyDown={(event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => {
          if (!(event.key === "Enter" || event.key === " ")) {
            return;
          }

          event.preventDefault();
          openFilePicker();
        }}
        role="button"
        tabIndex={0}
      >
        <ImportDropzoneContent
          fileName={archiveSource?.name}
          help={dropzoneHelp}
        />
      </div>
    );
  },
  ImportActions = function ImportActions({
    busy,
    transfer,
  }: {
    readonly busy: boolean;
    readonly transfer: ImportActionsTransfer;
  }): JSX.Element {
    const {
      archiveInputRef,
      archiveSource,
      clearArchive,
      handlePickerChange,
      openFilePicker,
    } = transfer;
    return (
      <div className="import-actions">
        <button
          className="button"
          disabled={busy}
          onClick={openFilePicker}
          type="button"
        >
          Choose archive
        </button>
        <button
          className="import-clear"
          disabled={!archiveSource || busy}
          onClick={clearArchive}
          type="button"
        >
          Clear file
        </button>
        <input
          accept=".zip,application/zip"
          className="image-slot-input"
          onChange={handlePickerChange}
          ref={(element: LockedHTMLInputElement | null): void => {
            Reflect.set(archiveInputRef, "current", element);
          }}
          type="file"
        />
      </div>
    );
  },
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
