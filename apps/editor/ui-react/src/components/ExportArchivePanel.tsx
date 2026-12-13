import { ExportGlyph } from "./ArchiveGlyphs";
import type { useArchiveExport } from "../lib/useArchiveExport";
import type { Collection, Showcase } from "../types/domain";

type ArchiveExportController = ReturnType<typeof useArchiveExport>;

interface ExportSelectionListProps {
  ariaLabel: string;
  disabled: boolean;
  emptyText: string;
  items: { id: number | string; name: string }[];
  label: string;
  onToggle: (id: number, checked: boolean) => void;
  selectedIds: number[];
  help?: string | null;
}

/* One record picker: the collections list and the showcases list are the same
   control over different data, so the label, the count and the chip row are
   written once. `onToggle` owns the selection rules, including the showcase's
   pull on its collections. */
function ExportSelectionList({
  ariaLabel,
  disabled,
  emptyText,
  items,
  label,
  onToggle,
  selectedIds,
  help,
}: ExportSelectionListProps) {
  return (
    <div className="field-block">
      <span>
        {label}
        <span className="import-count" aria-hidden="true">
          {selectedIds.length}/{items.length}
        </span>
      </span>
      <div
        className="export-collection-list"
        role="group"
        aria-label={ariaLabel}
      >
        {items.length ? (
          items.map((item) => {
            const id = Number(item.id);

            return (
              <label className="export-collection-option" key={item.id}>
                <input
                  checked={selectedIds.includes(id)}
                  disabled={disabled}
                  onChange={(event) => onToggle(id, event.target.checked)}
                  type="checkbox"
                />
                <span>{item.name}</span>
              </label>
            );
          })
        ) : (
          <p className="import-empty">{emptyText}</p>
        )}
      </div>
      {help ? <p className="field-help">{help}</p> : null}
    </div>
  );
}

interface ExportArchivePanelProps {
  busy: boolean;
  collections: Collection[];
  showcases: Showcase[];
  transfer: ArchiveExportController;
}

// The export card: the two record pickers, what the .zip holds, and the
// download action. A selected showcase blocks the export until every
// collection it needs is selected too.
export function ExportArchivePanel({
  busy,
  collections,
  showcases,
  transfer,
}: ExportArchivePanelProps) {
  const {
    blockedExportMessage,
    exportingArchive,
    handleCollectionToggle,
    handleShowcaseToggle,
    isExportBlocked,
    runExport,
    selectedExportCollectionIds,
    selectedExportShowcaseIds,
    summary,
  } = transfer;
  const frozen = busy || exportingArchive;

  return (
    <section aria-labelledby="import-export-title" className="import-card">
      <div className="import-card-head">
        <span className="import-card-glyph" aria-hidden="true">
          <ExportGlyph />
        </span>
        <div className="import-card-copy">
          <p className="eyebrow">Take data out</p>
          <h2 id="import-export-title">Export an archive</h2>
          <p>
            Pack the collections and showcases you choose into one portable
            .zip. Only the pictures they use travel with them.
          </p>
        </div>
      </div>

      <ExportSelectionList
        ariaLabel="Collections to export"
        disabled={frozen}
        emptyText="No collections yet. Import an archive, or create a collection first."
        items={collections}
        label="Collections to export"
        onToggle={handleCollectionToggle}
        selectedIds={selectedExportCollectionIds}
      />

      <ExportSelectionList
        ariaLabel="Showcases to export"
        disabled={frozen}
        emptyText="No showcases yet. A showcase exports together with the collections it uses."
        help="Picking a showcase also picks the collections it needs. The export waits until every one of them is selected."
        items={showcases}
        label="Showcases to export"
        onToggle={handleShowcaseToggle}
        selectedIds={selectedExportShowcaseIds}
      />

      <div className="import-archive-contents">
        <p className="import-archive-contents-title">Inside the .zip</p>
        <ul>
          <li>
            <code>banknotes.db</code>
            <span>The collections and showcases you picked</span>
          </li>
          <li>
            <code>images/</code>
            <span>Only the pictures those collections use</span>
          </li>
        </ul>
      </div>

      {isExportBlocked ? (
        <p className="error-text">{blockedExportMessage}</p>
      ) : null}

      <div className="import-card-footer">
        <p className="import-summary" aria-live="polite">
          {summary}
        </p>
        <button
          className="button button-primary"
          disabled={
            exportingArchive ||
            busy ||
            isExportBlocked ||
            !selectedExportCollectionIds.length
          }
          onClick={runExport}
          type="button"
        >
          Download archive
        </button>
      </div>
    </section>
  );
}
