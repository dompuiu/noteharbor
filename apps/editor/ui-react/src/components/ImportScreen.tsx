import type { Collection, Showcase } from "../types/domain";
import { useEffect, useRef, useState } from "react";
import type { ArchiveResult } from "../lib/useArchiveExport";
import ExportArchivePanel from "./ExportArchivePanel";
import ImportArchivePanel from "./ImportArchivePanel";
import ImportStatusLines from "./ImportStatusLines";
import type { ReactNode } from "react";
import archiveFilesModule from "../lib/archiveFiles";
import archiveGlyphsModule from "./ArchiveGlyphs";
import assignLocation from "../lib/navigation";
import chooseLazy from "../lib/chooseLazy";
import confirmDialogModule from "./ConfirmDialog";
import routesModule from "../lib/routes";
import useArchiveExport from "../lib/useArchiveExport";
import useArchiveImport from "../lib/useArchiveImport";
import useClearAppData from "../lib/useClearAppData";
import useOperationStatus from "../lib/useOperationStatus";

let { ArchiveGlyph } = archiveGlyphsModule,
  { CATALOG_ROUTES } = routesModule,
  { formatOperationLabel } = archiveFilesModule,
  { useConfirmation } = confirmDialogModule;

interface ImportScreenProps {
  collections: Collection[];
  collectionsError: string;
  loadingCollections: boolean;
  showcases?: Showcase[];
  showcasesError?: string;
  loadingShowcases?: boolean;
}

// The Import screen: one .zip in, one .zip out, and the empty-catalog reset.
// The transfer logic lives in useArchiveImport, useArchiveExport and
// `useClearAppData`; this component owns the shared error line and the result
// Card, and lays the two panels out around them.
const summaryValue = function summaryValue(
    loading: boolean,
    count: number,
  ): string | number {
    if (loading) {
      return "—";
    }
    return count;
  },
  clearDataLabel = function clearDataLabel(clearingData: boolean): string {
    if (clearingData) {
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
  overlayAriaLabel = function overlayAriaLabel(importing: boolean): string {
    if (importing) {
      return "Importing archive";
    }
    return "Preparing archive export";
  },
  overlayTitle = function overlayTitle(importing: boolean): string {
    if (importing) {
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
  ImportScreen = function ImportScreen({
    collections,
    collectionsError,
    loadingCollections,
    showcases = [],
    showcasesError = "",
    loadingShowcases = false,
  }: ImportScreenProps) {
    const [archiveResult, setArchiveResult] = useState<
        ArchiveResult | undefined
      >(undefined),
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
      panelScrollRef = useRef<HTMLDivElement>(null),
      [canScrollUp, setCanScrollUp] = useState(false),
      [canScrollDown, setCanScrollDown] = useState(false),
      scrollFadeClass = scrollFadeClassFor(canScrollUp, canScrollDown),
      content = summaryValue(loadingCollections, collections.length),
      content2 = summaryValue(loadingShowcases, showcases.length),
      content3 = clearDataLabel(clearingData);

    // The panel's content is taller than its viewport on small windows, so the
    // Scroll region grows a fade on the edge that has more content. A
    // Zero-height box (a hidden panel, or `jsdom`) reports neither fade.
    let updatePanelScrollFades = function updatePanelScrollFades() {
      const element = panelScrollRef.current;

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
      const timer = window.setTimeout(updatePanelScrollFades, 0);
      window.addEventListener("resize", updatePanelScrollFades);

      return () => {
        window.clearTimeout(timer);
        window.removeEventListener("resize", updatePanelScrollFades);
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
        <div className="panel import-panel">
          <div
            className={`import-panel-scroll${scrollFadeClass}`}
            onScroll={updatePanelScrollFades}
            ref={panelScrollRef}
          >
            <header className="import-head">
              <div className="import-head-copy">
                <p className="eyebrow">Archive Import and Export</p>
                <h1>Move your archive in and out</h1>
                <p className="import-lede">
                  One .zip carries your collections, your showcases, and only
                  the pictures they reference. An import can replace data, so
                  export a copy first if you need one.
                </p>
              </div>
              <dl className="import-facts" aria-label="Current catalog">
                <div className="import-fact">
                  <dt>Collections</dt>
                  <dd>{content}</dd>
                </div>
                <div className="import-fact">
                  <dt>Showcases</dt>
                  <dd>{content2}</dd>
                </div>
                <div className="import-fact">
                  <dt>Archive</dt>
                  <dd>.zip</dd>
                </div>
              </dl>
            </header>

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

            <div className="import-grid">
              <ImportArchivePanel busy={isBusy} transfer={importTransfer} />
              <ExportArchivePanel
                busy={isBusy}
                collections={collections}
                showcases={showcases}
                transfer={exportTransfer}
              />
            </div>

            {archiveResult?.exported && (
              <ArchiveResultCard
                result={archiveResult}
                collectionCount={collections.length}
              />
            )}

            <section className="import-danger-card">
              <div className="import-danger-copy">
                <p className="eyebrow">Danger zone</p>
                <h2>Start over with an empty catalog</h2>
                <p>
                  Deletes every collection, showcase, and picture stored in this
                  app. Export an archive first if you may want them back.
                </p>
              </div>
              <button
                className="button button-danger-soft"
                disabled={clearingData || isBusy}
                onClick={clearData}
                type="button"
              >
                {content3}
              </button>
            </section>
          </div>
        </div>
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
  }: ArchiveResultCardProps) {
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
  }: TransferProgressOverlayProps) {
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

interface ArchiveResultCardProps {
  collectionCount: number;
  result: ArchiveResult;
}

interface TransferProgressOverlayProps {
  archiveName: string;
  collectionCount: number;
  exporting: boolean;
  importing: boolean;
  showcaseCount: number;
  uploadProgress: { percent: number | undefined; phase: string } | undefined;
}

export default ImportScreen;
