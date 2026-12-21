import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import useArchiveExport, {
  type ArchiveResult,
} from "../lib/use-archive-export";
import type DomainTypes from "../types/domain";
import ExportArchivePanel from "./export-archive-panel";
import ImportArchivePanel from "./import-archive-panel";
import ImportStatusLines from "./import-status-lines";
import archiveFilesModule from "../lib/archive-files";
import archiveGlyphsModule from "./archive-glyphs";
import assignLocation from "../lib/navigation";
import chooseLazy from "../lib/choose-lazy";
import confirmDialogModule from "./confirm-dialog";
import routesModule from "../lib/routes";
import useArchiveImport from "../lib/use-archive-import";
import useClearAppData from "../lib/use-clear-app-data";
import useOperationStatus from "../lib/use-operation-status";

interface ImportScreenProperties {
  collections: DomainTypes.Collection[];
  collectionsError: string;
  loadingCollections: boolean;
  showcases?: DomainTypes.Showcase[];
  showcasesError?: string;
  loadingShowcases?: boolean;
}

interface ImportPanelFrameProperties {
  children: ReactNode;
  onScroll: () => void;
  panelScrollRef: RefObject<HTMLDivElement | null>;
  scrollFadeClass: string;
}

interface ImportFactsProperties {
  collectionsValue: ReactNode;
  showcasesValue: ReactNode;
}

interface ImportHeaderProperties {
  collectionsSummary: ReactNode;
  showcasesSummary: ReactNode;
}

interface ImportDangerCardProperties {
  buttonLabel: string;
  clearingData: boolean;
  isBusy: boolean;
  onClearData: () => void;
}

interface ImportTransferPanelsProperties {
  busy: boolean;
  collections: DomainTypes.Collection[];
  exportTransfer: ReturnType<typeof useArchiveExport>;
  importTransfer: ReturnType<typeof useArchiveImport>;
  showcases: DomainTypes.Showcase[];
}

// The header summary: how many collections and showcases the catalog holds.
// Also names the archive format.
const { ArchiveGlyph } = archiveGlyphsModule,
  { CATALOG_ROUTES } = routesModule,
  { formatOperationLabel } = archiveFilesModule,
  { useConfirmation } = confirmDialogModule,
  ImportFacts = function ImportFacts({
    collectionsValue,
    showcasesValue,
  }: ImportFactsProperties) {
    return (
      <dl className="import-facts" aria-label="Current catalog">
        <div className="import-fact">
          <dt>Collections</dt>
          <dd>{collectionsValue}</dd>
        </div>
        <div className="import-fact">
          <dt>Showcases</dt>
          <dd>{showcasesValue}</dd>
        </div>
        <div className="import-fact">
          <dt>Archive</dt>
          <dd>.zip</dd>
        </div>
      </dl>
    );
  },
  ImportHeader = function ImportHeader({
    collectionsSummary,
    showcasesSummary,
  }: ImportHeaderProperties) {
    return (
      <header className="import-head">
        <div className="import-head-copy">
          <p className="eyebrow">Archive Import and Export</p>
          <h1>Move your archive in and out</h1>
          <p className="import-lede">
            One .zip carries your collections, your showcases, and only the
            pictures they reference. An import can replace data, so export a
            copy first if you need one.
          </p>
        </div>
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
  }: ImportTransferPanelsProperties) {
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
  ImportDangerCard = function ImportDangerCard({
    buttonLabel,
    clearingData,
    isBusy,
    onClearData,
  }: ImportDangerCardProperties) {
    return (
      <section className="import-danger-card">
        <div className="import-danger-copy">
          <p className="eyebrow">Danger zone</p>
          <h2>Start over with an empty catalog</h2>
          <p>
            Deletes every collection, showcase, and picture stored in this app.
            Export an archive first if you may want them back.
          </p>
        </div>
        <button
          className="button button-danger-soft"
          disabled={clearingData || isBusy}
          onClick={onClearData}
          type="button"
        >
          {buttonLabel}
        </button>
      </section>
    );
  },
  // The Import screen: one .zip in, one .zip out, and the empty-catalog reset.
  // The transfer logic lives in useArchiveImport, useArchiveExport and
  // `useClearAppData`; this component owns the shared error line and the result
  // Card, and lays the two panels out around them.
  summaryValue = function summaryValue(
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
  overlayAriaLabel = function overlayAriaLabel(isImporting: boolean): string {
    if (isImporting) {
      return "Importing archive";
    }
    return "Preparing archive export";
  },
  overlayTitle = function overlayTitle(isImporting: boolean): string {
    if (isImporting) {
      return "Importing archive...";
    }
    return "Preparing export...";
  },
  importProgressContent = function importProgressContent(options: {
    exporting: boolean;
    uploadProgress: { percent: number | undefined; phase: string } | undefined;
    uploading: boolean;
  }): ReactNode {
    const { exporting, uploadProgress, uploading } = options;
    if (uploading) {
      return (
        <div className="import-progress-meter">
          <progress
            value={uploadProgress?.percent ?? 0}
            max="100"
            aria-label="Upload progress"
          />
          <span className="muted">{uploadProgress?.percent}% uploaded</span>
        </div>
      );
    }
    let content3;
    if (exporting) {
      content3 = "Packing the selected records...";
    } else if (uploadProgress?.phase === "processing") {
      content3 = "Upload complete. Processing on server...";
    } else {
      content3 = "Working...";
    }
    return <p className="muted import-progress-detail">{content3}</p>;
  },
  ImportPanelFrame = function ImportPanelFrame({
    children,
    onScroll,
    panelScrollRef,
    scrollFadeClass,
  }: ImportPanelFrameProperties) {
    return (
      <div className="panel import-panel">
        <div
          className={`import-panel-scroll${scrollFadeClass}`}
          onScroll={onScroll}
          ref={panelScrollRef}
        >
          {children}
        </div>
      </div>
    );
  },
  ImportScreen = function ImportScreen({
    collections,
    collectionsError,
    loadingCollections,
    showcases = [],
    showcasesError = "",
    loadingShowcases = false,
  }: ImportScreenProperties) {
    const [archiveResult, setArchiveResult] = useState<
        ArchiveResult | undefined
      >(),
      [error, setError] = useState(""),
      // The transfer flags live here because the operation poll follows them; the
      // Import and export hooks receive them back with their setters.
      [submittingArchive, setSubmittingArchive] = useState(false),
      [exportingArchive, setExportingArchive] = useState(false),
      { confirm: requestConfirmation, dialog: confirmDialog } =
        useConfirmation(),
      isTransferring = submittingArchive || exportingArchive,
      operationStatus = useOperationStatus(isTransferring),
      { isBusy } = operationStatus,
      busyMessage = chooseLazy(
        isBusy,
        () =>
          `This action is unavailable while ${formatOperationLabel(operationStatus.currentOperation)} is in progress.`,
        () => "",
      ),
      clearResult = () => setArchiveResult(undefined),
      importTransfer = useArchiveImport({
        busyMessage,
        isBusy,
        onClearResult: clearResult,
        onImported: () => {
          clearResult();
          assignLocation(CATALOG_ROUTES.collections);
        },
        requestConfirmation,
        setError,
        setSubmittingArchive,
        submittingArchive,
      }),
      exportTransfer = useArchiveExport({
        busyMessage,
        collections,
        exportingArchive,
        isBusy,
        onClearResult: clearResult,
        onExported: setArchiveResult,
        setError,
        setExportingArchive,
        showcases,
      }),
      { clearData, clearingData } = useClearAppData({
        busyMessage,
        isBusy,
        onClearResult: clearResult,
        requestConfirmation,
        setError,
      }),
      panelScrollReference = useRef<HTMLDivElement>(null),
      [canScrollUp, setCanScrollUp] = useState(false),
      [canScrollDown, setCanScrollDown] = useState(false),
      scrollFadeClass = scrollFadeClassFor(canScrollUp, canScrollDown),
      collectionsSummary = summaryValue(loadingCollections, collections.length),
      showcasesSummary = summaryValue(loadingShowcases, showcases.length),
      clearDataButtonLabel = clearDataLabel(clearingData),
      // The panel's content is taller than its viewport on small windows, so the
      // Scroll region grows a fade on the edge that has more content. A
      // Zero-height box (a hidden panel, or `jsdom`) reports neither fade.
      updatePanelScrollFades = function updatePanelScrollFades() {
        const element = panelScrollReference.current;

        if (!element) {
          setCanScrollUp(false);
          setCanScrollDown(false);
          return;
        }

        setCanScrollUp(element.scrollTop > 1);
        setCanScrollDown(
          element.scrollHeight - element.clientHeight - element.scrollTop > 1,
        );
      };

    useEffect(() => {
      updatePanelScrollFades();

      // The first measurement runs before the browser has laid the panel out,
      // So take it once more on the next task.
      const timer = setTimeout(updatePanelScrollFades, 0),
        element = panelScrollReference.current;
      let observer: ResizeObserver | undefined;

      if (element && typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(updatePanelScrollFades);
        observer.observe(element);
      }

      return () => {
        clearTimeout(timer);
        observer?.disconnect();
      };
    }, [
      archiveResult,
      collections.length,
      error,
      loadingCollections,
      loadingShowcases,
      exportTransfer.selectedExportCollectionIds.length,
      exportTransfer.selectedExportShowcaseIds.length,
      showcases.length,
    ]);

    return (
      <section className="screen-stack narrow-stack import-screen">
        {confirmDialog}
        <ImportPanelFrame
          onScroll={updatePanelScrollFades}
          panelScrollRef={panelScrollReference}
          scrollFadeClass={scrollFadeClass}
        >
          <ImportHeader
            collectionsSummary={collectionsSummary}
            showcasesSummary={showcasesSummary}
          />

          <ImportStatusLines
            busyMessage={busyMessage}
            collectionsError={collectionsError}
            error={error}
            isBusy={isBusy}
            isTransferring={isTransferring}
            loadingCollections={loadingCollections}
            loadingShowcases={loadingShowcases}
            showcasesError={showcasesError}
          />

          <ImportTransferPanels
            busy={isBusy}
            collections={collections}
            exportTransfer={exportTransfer}
            importTransfer={importTransfer}
            showcases={showcases}
          />

          {archiveResult?.exported && (
            <ArchiveResultCard
              result={archiveResult}
              collectionCount={collections.length}
            />
          )}

          <ImportDangerCard
            buttonLabel={clearDataButtonLabel}
            clearingData={clearingData}
            isBusy={isBusy}
            onClearData={clearData}
          />
        </ImportPanelFrame>
        {Boolean(isTransferring) && (
          <TransferProgressOverlay
            archiveName={importTransfer.archiveSource?.name ?? ""}
            uploadProgress={importTransfer.archiveUploadProgress}
            importing={submittingArchive}
            exporting={exportingArchive}
            collectionCount={exportTransfer.selectedExportCollectionIds.length}
            showcaseCount={exportTransfer.selectedExportShowcaseIds.length}
          />
        )}
      </section>
    );
  },
  ArchiveResultCard = function ArchiveResultCard({
    collectionCount,
    result,
  }: ArchiveResultCardProperties) {
    return (
      <section className="import-result" role="status">
        <span className="import-result-glyph" aria-hidden="true">
          <ArchiveGlyph />
        </span>
        <div className="import-result-copy">
          <h2>Your archive is ready</h2>
          <p className="import-result-file">{result.exported}</p>
          {Boolean(result.path) && (
            <p className="import-result-meta">Saved to {result.path}</p>
          )}
          <p className="import-result-meta">
            Collections included: {result.selectedCount ?? collectionCount} ·
            Showcases included: {result.selectedShowcaseCount ?? 0}
          </p>
          {result.omittedShowcases != undefined &&
            result.omittedShowcases.length > 0 && (
              <p className="warning-text">
                Omitted showcases (they use notes outside the selection):{" "}
                {result.omittedShowcases.join(", ")}
              </p>
            )}
        </div>
      </section>
    );
  },
  // The overlay that replaces the panel while a transfer runs: which one, how
  // Far the upload got, or what the export is doing.
  TransferProgressOverlay = function TransferProgressOverlay({
    archiveName,
    collectionCount,
    exporting,
    importing,
    showcaseCount,
    uploadProgress,
  }: TransferProgressOverlayProperties) {
    const uploading =
        importing &&
        uploadProgress?.phase === "uploading" &&
        Number.isInteger(uploadProgress.percent),
      resolvedAriaLabel = overlayAriaLabel(importing),
      content = overlayTitle(importing),
      content2 = importProgressContent({
        exporting,
        uploadProgress,
        uploading,
      });
    return (
      <div
        className="import-progress-overlay"
        role="alertdialog"
        aria-modal="true"
        aria-live="polite"
        aria-label={resolvedAriaLabel}
      >
        <div className="import-progress-card">
          <span
            className="scrape-spinner import-progress-spinner"
            aria-hidden="true"
          />
          <p className="import-progress-title">{content}</p>
          {Boolean(importing && archiveName) && (
            <p className="muted import-progress-detail">{archiveName}</p>
          )}
          {Boolean(exporting) && (
            <p className="muted import-progress-detail">
              {collectionCount} collection(s), {showcaseCount} showcase(s)
              selected
            </p>
          )}
          {content2}
        </div>
      </div>
    );
  };

interface ArchiveResultCardProperties {
  collectionCount: number;
  result: ArchiveResult;
}

interface TransferProgressOverlayProperties {
  archiveName: string;
  collectionCount: number;
  exporting: boolean;
  importing: boolean;
  showcaseCount: number;
  uploadProgress: { percent: number | undefined; phase: string } | undefined;
}

export default ImportScreen;
