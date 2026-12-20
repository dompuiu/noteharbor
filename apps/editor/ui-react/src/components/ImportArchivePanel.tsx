import archiveFilesModule from "../lib/archiveFiles";
import archiveGlyphsModule from "./ArchiveGlyphs";
import type useArchiveImport from "../lib/useArchiveImport";

type ArchiveImportController = ReturnType<typeof useArchiveImport>;

interface ImportArchivePanelProps {
  busy: boolean;
  transfer: ArchiveImportController;
}

let { ArchiveGlyph, ImportGlyph } = archiveGlyphsModule,
  { formatFileSize } = archiveFilesModule,
  resolveDropzoneClassName = function resolveDropzoneClassName(
    archiveDropActive: boolean,
    archiveSource: unknown,
  ): string {
    let className = "";
    if (archiveDropActive) {
      className += " image-dropzone--active";
    }
    if (archiveSource) {
      className += " import-dropzone--filled";
    }
    return className;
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
  };

// The import card: the mode choice, the drop zone and the archive picker.
// `busy` is the server's own operation state, which freezes every control;
// The panel's own `submittingArchive` freezes the same controls during the
// Upload.
const ImportArchivePanel = function ImportArchivePanel({
  busy,
  transfer,
}: ImportArchivePanelProps) {
  const {
      archiveDropActive,
      archiveInputRef,
      archiveSource,
      dropHandlers,
      handlePickerChange,
      importMode,
      openFilePicker,
      clearArchive,
      setImportMode,
      submitImport,
      submittingArchive,
    } = transfer,
    archiveSize = formatFileSize(archiveSource?.size),
    frozen = busy || submittingArchive,
    dropzoneClassName = resolveDropzoneClassName(
      archiveDropActive,
      archiveSource,
    ),
    dropzoneHelp = resolveDropzoneHelp(archiveSource, archiveSize);

  return (
    <form className="import-card" onSubmit={submitImport}>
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

      <div className="field-block">
        <span>How to apply it</span>
        <div
          className="import-mode-grid"
          role="radiogroup"
          aria-label="Import mode"
        >
          <label className="import-mode-option">
            <input
              aria-label="Replace everything"
              checked={importMode === "replace"}
              disabled={frozen}
              name="import-mode"
              onChange={() => setImportMode("replace")}
              type="radio"
              value="replace"
            />
            <span className="import-mode-copy">
              <strong>Replace everything</strong>
              <span>
                The archive becomes the catalog. Whatever it does not contain is
                deleted.
              </span>
            </span>
          </label>
          <label className="import-mode-option">
            <input
              aria-label="Merge by name"
              checked={importMode === "merge"}
              disabled={frozen}
              name="import-mode"
              onChange={() => setImportMode("merge")}
              type="radio"
              value="merge"
            />
            <span className="import-mode-copy">
              <strong>Merge by name</strong>
              <span>
                Collections named in the archive are rebuilt; everything else
                stays as it is.
              </span>
            </span>
          </label>
        </div>
      </div>

      <div className="field-block">
        <span>Archive file</span>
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
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openFilePicker();
            }
          }}
          role="button"
          tabIndex={0}
        >
          <div className="import-dropzone-content">
            <span className="import-dropzone-glyph" aria-hidden="true">
              <ArchiveGlyph />
            </span>
            <strong>{archiveSource?.name || "Drop a .zip archive here"}</strong>
            <p className="import-dropzone-help">{dropzoneHelp}</p>
          </div>
        </div>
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
      </div>

      <div className="import-card-footer">
        <p className="import-footnote">
          If the import fails, nothing changes. The archive is checked before it
          is applied.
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
