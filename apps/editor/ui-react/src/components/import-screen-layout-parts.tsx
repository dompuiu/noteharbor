"use no memo";

import type DomainTypes from "../types/domain";
import ExportArchivePanel from "./export-archive-panel";
import ImportArchivePanel from "./import-archive-panel";
import type { JSX } from "react";
import type useArchiveExport from "../lib/use-archive-export";
import type useArchiveImport from "../lib/use-archive-import";

interface ImportPanelFrameProperties {
  readonly children: LockedReactNode;
  readonly onScroll: () => void;
  readonly panelScrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly scrollFadeClass: string;
}

interface ImportFactsProperties {
  readonly collectionsValue: LockedReactNode;
  readonly showcasesValue: LockedReactNode;
}

interface ImportHeaderProperties {
  readonly collectionsSummary: LockedReactNode;
  readonly showcasesSummary: LockedReactNode;
}

interface ImportDangerCardProperties {
  readonly buttonLabel: string;
  readonly clearingData: boolean;
  readonly isBusy: boolean;
  readonly onClearData: () => void;
}

interface ImportTransferPanelsProperties {
  readonly busy: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly exportTransfer: ReturnType<typeof useArchiveExport>;
  readonly importTransfer: ReturnType<typeof useArchiveImport>;
  readonly showcases: readonly DomainTypes.Showcase[];
}

const summaryValue = function summaryValue(
    isLoading: boolean,
    count: number,
  ): string | number {
    if (isLoading) {
      return "—";
    }
    return count;
  },
  clearDataLabel = function clearDataLabel(isClearingData: boolean): string {
    if (isClearingData) {
      return "Deleting data...";
    }
    return "Delete current data";
  },
  scrollFadeClassFor = function scrollFadeClassFor(
    canScrollUp: boolean,
    canScrollDown: boolean,
  ): string {
    if (canScrollUp) {
      if (canScrollDown) {
        return " import-panel-scroll--fade-both";
      }
      return " import-panel-scroll--fade-top";
    }
    if (canScrollDown) {
      return " import-panel-scroll--fade-bottom";
    }
    return "";
  },
  ImportFactRow = function ImportFactRow({
    label,
    value,
  }: {
    readonly label: string;
    readonly value: LockedReactNode;
  }): JSX.Element {
    return (
      <div className="import-fact">
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    );
  },
  // The header summary: how many collections and showcases the catalog holds.
  // Also names the archive format.
  ImportFacts = function ImportFacts({
    collectionsValue,
    showcasesValue,
  }: ImportFactsProperties): JSX.Element {
    return (
      <dl className="import-facts" aria-label="Current catalog">
        <ImportFactRow label="Collections" value={collectionsValue} />
        <ImportFactRow label="Showcases" value={showcasesValue} />
        <ImportFactRow label="Archive" value=".zip" />
      </dl>
    );
  },
  ImportHeaderCopy = function ImportHeaderCopy(): JSX.Element {
    return (
      <div className="import-head-copy">
        <p className="eyebrow">Archive Import and Export</p>
        <h1>Move your archive in and out</h1>
        <p className="import-lede">
          One .zip carries your collections, your showcases, and only the
          pictures they reference. An import can replace data, so export a copy
          first if you need one.
        </p>
      </div>
    );
  },
  ImportHeader = function ImportHeader({
    collectionsSummary,
    showcasesSummary,
  }: ImportHeaderProperties): JSX.Element {
    return (
      <header className="import-head">
        <ImportHeaderCopy />
        <ImportFacts
          collectionsValue={collectionsSummary}
          showcasesValue={showcasesSummary}
        />
      </header>
    );
  },
  ImportTransferPanels = function ImportTransferPanels({
    busy,
    collections,
    exportTransfer,
    importTransfer,
    showcases,
  }: ImportTransferPanelsProperties): JSX.Element {
    return (
      <div className="import-grid">
        <ImportArchivePanel busy={busy} transfer={importTransfer} />
        <ExportArchivePanel
          busy={busy}
          collections={collections}
          showcases={showcases}
          transfer={exportTransfer}
        />
      </div>
    );
  },
  ImportDangerCopy = function ImportDangerCopy(): JSX.Element {
    return (
      <div className="import-danger-copy">
        <p className="eyebrow">Danger zone</p>
        <h2>Start over with an empty catalog</h2>
        <p>
          Deletes every collection, showcase, and picture stored in this app.
          Export an archive first if you may want them back.
        </p>
      </div>
    );
  },
  ImportDangerCard = function ImportDangerCard(
    properties: ImportDangerCardProperties,
  ): JSX.Element {
    return (
      <section className="import-danger-card">
        <ImportDangerCopy />
        <button
          className="button button-danger-soft"
          disabled={properties.clearingData || properties.isBusy}
          onClick={properties.onClearData}
          type="button"
        >
          {properties.buttonLabel}
        </button>
      </section>
    );
  },
  ImportPanelFrame = function ImportPanelFrame({
    children,
    onScroll,
    panelScrollRef,
    scrollFadeClass,
  }: ImportPanelFrameProperties): JSX.Element {
    return (
      <div className="panel import-panel">
        <div
          className={`import-panel-scroll${scrollFadeClass}`}
          onScroll={onScroll}
          ref={(element: LockedHTMLDivElement | null): void => {
            Reflect.set(panelScrollRef, "current", element);
          }}
        >
          {children}
        </div>
      </div>
    );
  },
  importScreenLayoutPartsModule = {
    ImportDangerCard,
    ImportHeader,
    ImportPanelFrame,
    ImportTransferPanels,
    clearDataLabel,
    scrollFadeClassFor,
    summaryValue,
  };

export default importScreenLayoutPartsModule;
