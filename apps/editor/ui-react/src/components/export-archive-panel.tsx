import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import archiveGlyphsModule from "./archive-glyphs";
import type useArchiveExport from "../lib/use-archive-export";

type ArchiveExportController = ReturnType<typeof useArchiveExport>;

interface ExportSelectionListProperties {
  readonly disabled: boolean;
  readonly emptyText: string;
  readonly items: readonly {
    readonly id: number | string;
    readonly name: string;
  }[];
  readonly label: string;
  readonly onToggle: (id: number, isChecked: boolean) => void;
  readonly selectedIds: readonly number[];
  readonly help?: string;
}

interface ArchiveContentsItemProperties {
  readonly description: string;
  readonly name: string;
}

/* One record picker: the collections list and the showcases list are the same
   control over different data, so the label, the count and the chip row are
   written once. `onToggle` owns the selection rules, including the showcase's
   pull on its collections. */
const { ExportGlyph } = archiveGlyphsModule,
  ExportSelectionList = function ExportSelectionList({
    disabled,
    emptyText,
    items,
    label,
    onToggle,
    selectedIds,
    help,
  }: ExportSelectionListProperties): JSX.Element {
    let content: JSX.Element | JSX.Element[] = (
      <p className="import-empty">{emptyText}</p>
    );
    if (items.length > 0) {
      content = items.map((item) => {
        const id = Number(item.id);

        return (
          <label className="export-collection-option" key={item.id}>
            <input
              checked={selectedIds.includes(id)}
              disabled={disabled}
              onChange={(
                event: LockedReactChangeEvent<LockedHTMLInputElement>,
              ) => {
                onToggle(id, event.target.checked);
              }}
              type="checkbox"
            />
            <span>{item.name}</span>
          </label>
        );
      });
    }
    return (
      <div className="field-block">
        <span>
          {label}
          <span className="import-count" aria-hidden="true">
            {selectedIds.length}/{items.length}
          </span>
        </span>
        <div className="export-collection-list" role="group" aria-label={label}>
          {content}
        </div>
        {Boolean(help) && <p className="field-help">{help}</p>}
      </div>
    );
  },
  ArchiveContentsItem = function ArchiveContentsItem({
    description,
    name,
  }: ArchiveContentsItemProperties): JSX.Element {
    return (
      <li>
        <code>{name}</code>
        <span>{description}</span>
      </li>
    );
  },
  ExportCardHead = function ExportCardHead(): JSX.Element {
    return (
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
    );
  },
  ArchiveContents = function ArchiveContents(): JSX.Element {
    return (
      <div className="import-archive-contents">
        <p className="import-archive-contents-title">Inside the .zip</p>
        <ul>
          <ArchiveContentsItem
            description="The collections and showcases you picked"
            name="banknotes.db"
          />
          <ArchiveContentsItem
            description="Only the pictures those collections use"
            name="images/"
          />
        </ul>
      </div>
    );
  },
  // The export card: the two record pickers, what the .zip holds, and the
  // Download action. A selected showcase blocks the export until every
  // Collection it needs is selected too.
  ExportArchivePanel = function ExportArchivePanel({
    busy,
    collections,
    showcases,
    transfer,
  }: ExportArchivePanelProperties): JSX.Element {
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
      } = transfer,
      frozen = busy || exportingArchive;

    return (
      <section aria-labelledby="import-export-title" className="import-card">
        <ExportCardHead />

        <ExportSelectionList
          disabled={frozen}
          emptyText="No collections yet. Import an archive, or create a collection first."
          items={collections}
          label="Collections to export"
          onToggle={handleCollectionToggle}
          selectedIds={selectedExportCollectionIds}
        />

        <ExportSelectionList
          disabled={frozen}
          emptyText="No showcases yet. A showcase exports together with the collections it uses."
          help="Picking a showcase also picks the collections it needs. The export waits until every one of them is selected."
          items={showcases}
          label="Showcases to export"
          onToggle={handleShowcaseToggle}
          selectedIds={selectedExportShowcaseIds}
        />

        <ArchiveContents />

        {isExportBlocked && (
          <p className="error-text">{blockedExportMessage}</p>
        )}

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
              selectedExportCollectionIds.length === 0
            }
            onClick={() => {
              void runExport();
            }}
            type="button"
          >
            Download archive
          </button>
        </div>
      </section>
    );
  };

interface ExportArchivePanelProperties {
  readonly busy: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly transfer: ArchiveExportController;
}

export default ExportArchivePanel;
