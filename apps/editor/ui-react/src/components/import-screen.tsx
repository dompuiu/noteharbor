import { type JSX, useEffect, useRef, useState } from "react";
import useArchiveExport, {
  type ArchiveResult,
} from "../lib/use-archive-export";
import type DomainTypes from "../types/domain";
import ImportStatusLines from "./import-status-lines";
import archiveFilesModule from "../lib/archive-files";
import assignLocation from "../lib/navigation";
import chooseLazy from "../lib/choose-lazy";
import confirmDialogModule from "./confirm-dialog";
import importScreenLayoutPartsModule from "./import-screen-layout-parts";
import importScreenResultModule from "./import-screen-result";
import routesModule from "../lib/routes";
import useArchiveImport from "../lib/use-archive-import";
import useClearAppData from "../lib/use-clear-app-data";
import useOperationStatus from "../lib/use-operation-status";

interface ImportScreenProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadingCollections: boolean;
  readonly showcases?: readonly DomainTypes.Showcase[];
  readonly showcasesError?: string;
  readonly loadingShowcases?: boolean;
}

const { CATALOG_ROUTES } = routesModule,
  { formatOperationLabel } = archiveFilesModule,
  { useConfirmation } = confirmDialogModule,
  {
    clearDataLabel,
    ImportDangerCard,
    ImportHeader,
    ImportPanelFrame,
    ImportTransferPanels,
    scrollFadeClassFor,
    summaryValue,
  } = importScreenLayoutPartsModule,
  { ArchiveResultCard, TransferProgressOverlay } = importScreenResultModule,
  // The Import screen: one .zip in, one .zip out, and the empty-catalog reset.
  // The transfer logic lives in useArchiveImport, useArchiveExport and
  // `useClearAppData`; this component owns the shared error line and the result
  // Card, and lays the two panels out around them.
  ImportScreen = function ImportScreen({
    collections,
    collectionsError,
    loadingCollections,
    showcases = [],
    showcasesError = "",
    loadingShowcases = false,
  }: ImportScreenProperties): JSX.Element {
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
      clearResult = (): void => {
        setArchiveResult(undefined);
      },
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
      updatePanelScrollFades = function updatePanelScrollFades(): void {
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
        element = panelScrollReference.current,
        observer = (function createObserver(): ResizeObserver | undefined {
          if (element && typeof ResizeObserver !== "undefined") {
            const createdObserver = new ResizeObserver(updatePanelScrollFades);
            createdObserver.observe(element);
            return createdObserver;
          }
          return undefined;
        })();

      return (): void => {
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

          {archiveResult !== undefined &&
            archiveResult.exported !== undefined &&
            archiveResult.exported !== "" && (
              <ArchiveResultCard
                result={archiveResult}
                collectionCount={collections.length}
              />
            )}

          <ImportDangerCard
            buttonLabel={clearDataButtonLabel}
            clearingData={clearingData}
            isBusy={isBusy}
            onClearData={() => {
              void clearData();
            }}
          />
        </ImportPanelFrame>
        {isTransferring && (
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
  };

export default ImportScreen;
