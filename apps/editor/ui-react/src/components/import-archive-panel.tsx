import archiveFilesModule from "../lib/archive-files";
import archiveGlyphsModule from "./archive-glyphs";
import type useArchiveImport from "../lib/use-archive-import";

type ArchiveImportController = ReturnType<typeof useArchiveImport>;

interface ImportArchivePanelProperties {
  busy: boolean;
  transfer: ArchiveImportController;
}

// The import card: the mode choice, the drop zone and the archive picker.
// `busy` is the server's own operation state, which freezes every control;
// The panel's own `submittingArchive` freezes the same controls during the
// Upload.
const { ArchiveGlyph, ImportGlyph } = archiveGlyphsModule,
  { formatFileSize } = archiveFilesModule,
  resolveDropzoneClassName = function resolveDropzoneClassName(
    isArchiveDropActive: boolean,
    archiveSource: unknown,
  ): string {
    let elementClass = "";
    if (isArchiveDropActive) {
      elementClass += " image-dropzone--active";
    }
    if (archiveSource) {
      elementClass += " import-dropzone--filled";
    }
    return elementClass;
  },
  resolveDropzoneHelp = function resolveDropzoneHelp(
    archiveSource: unknown,
    archiveSize: string,
  ): string {
    if (!archiveSource) {
      return "or choose a file from your computer";
    }
    if (archiveSize) {
      return `${archiveSize} · ready to import`;
    }
    return "ready to import";
  },
  ImportModeOption = function ImportModeOption({
    checked,
    description,
    disabled,
    label,
    onChange,
    value,
  }: {
    checked: boolean;
    description: string;
    disabled: boolean;
    label: string;
    onChange: () => void;
    value: string;
  }) {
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
    fileName: string | undefined;
    help: string;
  }) {
    return (
      <div className="import-dropzone-content">
        <span className="import-dropzone-glyph" aria-hidden="true">
          <ArchiveGlyph />
        </span>
        <strong>{fileName || "Drop a .zip archive here"}</strong>
        <p className="import-dropzone-help">{help}</p>
      </div>
    );
  },
  ImportCardHeader = function ImportCardHeader() {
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
    frozen: boolean;
    importMode: string;
    setImportMode: ArchiveImportController["setImportMode"];
  }) {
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
            onChange={() => setImportMode("replace")}
            value="replace"
          />
          <ImportModeOption
            checked={importMode === "merge"}
            description="Collections named in the archive are rebuilt; everything else stays as it is."
            disabled={frozen}
            label="Merge by name"
            onChange={() => setImportMode("merge")}
            value="merge"
          />
        </div>
      </div>
    );
  },
  ImportDropzone = function ImportDropzone({
    transfer,
  }: {
    transfer: ArchiveImportController;
  }) {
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
        onDragEnter={dropHandlers.onDragEnter}
        onDragLeave={dropHandlers.onDragLeave}
        onDragOver={dropHandlers.onDragOver}
        onDrop={dropHandlers.onDrop}
        onFocus={dropHandlers.onFocus}
        onBlur={dropHandlers.onBlur}
        onKeyDown={(event) => {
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
    busy: boolean;
    transfer: ArchiveImportController;
  }) {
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
          ref={archiveInputRef}
          type="file"
        />
      </div>
    );
  },
  ImportArchivePanel = function ImportArchivePanel({
    busy,
    transfer,
  }: ImportArchivePanelProperties) {
    const {
        archiveSource,
        importMode,
        setImportMode,
        submitImport,
        submittingArchive,
      } = transfer,
      frozen = busy || submittingArchive;

    return (
      <form className="import-card" onSubmit={submitImport}>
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
