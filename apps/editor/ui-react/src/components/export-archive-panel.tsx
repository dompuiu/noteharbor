"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import ExportSelectionList from "./export-selection-list";
import archiveGlyphsModule from "./archive-glyphs";
import type useArchiveExport from "../lib/use-archive-export";

type ArchiveExportController = ReturnType<typeof useArchiveExport>;

interface ArchiveContentsItemProperties {
  readonly description: string;
  readonly name: string;
}

interface ExportArchivePanelProperties {
  readonly busy: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly transfer: ArchiveExportController;
}

interface ExportArchiveListsProperties {
  readonly isFrozen: boolean;
  readonly properties: ExportArchivePanelProperties;
}

interface ExportCollectionsListProperties {
  readonly disabled: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly transfer: ArchiveExportController;
}

interface ExportShowcasesListProperties {
  readonly disabled: boolean;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly transfer: ArchiveExportController;
}

interface ExportArchiveFooterProperties {
  readonly disabled: boolean;
  readonly isBlocked: boolean;
  readonly message: string;
  readonly onExport: () => void;
  readonly summary: string;
}

interface ExportDownloadButtonProperties {
  readonly disabled: boolean;
  readonly onExport: () => void;
}

const { ExportGlyph } = archiveGlyphsModule,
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
  buildCollectionsListProperties = function buildCollectionsListProperties(
    properties: ExportCollectionsListProperties,
  ): ComponentProps<typeof ExportSelectionList> {
    return {
      disabled: properties.disabled,
      emptyText:
        "No collections yet. Import an archive, or create a collection first.",
      items: properties.collections,
      label: "Collections to export",
      onToggle: properties.transfer.handleCollectionToggle,
      selectedIds: properties.transfer.selectedExportCollectionIds,
    };
  },
  buildShowcasesListProperties = function buildShowcasesListProperties(
    properties: ExportShowcasesListProperties,
  ): ComponentProps<typeof ExportSelectionList> {
    return {
      disabled: properties.disabled,
      emptyText:
        "No showcases yet. A showcase exports together with the collections it uses.",
      help: "Picking a showcase also picks the collections it needs. The export waits until every one of them is selected.",
      items: properties.showcases,
      label: "Showcases to export",
      onToggle: properties.transfer.handleShowcaseToggle,
      selectedIds: properties.transfer.selectedExportShowcaseIds,
    };
  },
  ExportCollectionsSelection = function ExportCollectionsSelection(
    properties: ExportCollectionsListProperties,
  ): JSX.Element {
    return (
      <ExportSelectionList {...buildCollectionsListProperties(properties)} />
    );
  },
  ExportShowcasesSelection = function ExportShowcasesSelection(
    properties: ExportShowcasesListProperties,
  ): JSX.Element {
    return (
      <ExportSelectionList {...buildShowcasesListProperties(properties)} />
    );
  },
  ExportArchiveLists = function ExportArchiveLists({
    isFrozen,
    properties,
  }: ExportArchiveListsProperties): JSX.Element {
    return (
      <>
        <ExportCollectionsSelection
          collections={properties.collections}
          disabled={isFrozen}
          transfer={properties.transfer}
        />
        <ExportShowcasesSelection
          disabled={isFrozen}
          showcases={properties.showcases}
          transfer={properties.transfer}
        />
      </>
    );
  },
  ExportDownloadButton = function ExportDownloadButton(
    properties: ExportDownloadButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="button button-primary"
        disabled={properties.disabled}
        onClick={properties.onExport}
        type="button"
      >
        Download archive
      </button>
    );
  },
  ExportArchiveFooter = function ExportArchiveFooter(
    properties: ExportArchiveFooterProperties,
  ): JSX.Element {
    return (
      <>
        {properties.isBlocked && (
          <p className="error-text">{properties.message}</p>
        )}
        <div className="import-card-footer">
          <p className="import-summary" aria-live="polite">
            {properties.summary}
          </p>
          <ExportDownloadButton
            disabled={properties.disabled}
            onExport={properties.onExport}
          />
        </div>
      </>
    );
  },
  createExportHandler = function createExportHandler(
    runExport: () => Promise<void>,
  ): () => void {
    return function handleExport(): void {
      void runExport();
    };
  },
  buildExportFooterProperties = function buildExportFooterProperties(
    properties: ExportArchivePanelProperties,
    isFrozen: boolean,
  ): ExportArchiveFooterProperties {
    const { transfer } = properties;
    return {
      disabled:
        isFrozen ||
        transfer.isExportBlocked ||
        transfer.selectedExportCollectionIds.length === 0,
      isBlocked: transfer.isExportBlocked,
      message: transfer.blockedExportMessage,
      onExport: createExportHandler(transfer.runExport),
      summary: transfer.summary,
    };
  },
  // The export card: the two record pickers, what the .zip holds, and the
  // Download action. A selected showcase blocks the export until every
  // Collection it needs is selected too.
  ExportArchivePanel = function ExportArchivePanel(
    properties: ExportArchivePanelProperties,
  ): JSX.Element {
    const isFrozen = properties.busy || properties.transfer.exportingArchive,
      footerProperties = buildExportFooterProperties(properties, isFrozen);
    return (
      <section aria-labelledby="import-export-title" className="import-card">
        <ExportCardHead />
        <ExportArchiveLists isFrozen={isFrozen} properties={properties} />
        <ArchiveContents />
        <ExportArchiveFooter {...footerProperties} />
      </section>
    );
  };

export default ExportArchivePanel;
