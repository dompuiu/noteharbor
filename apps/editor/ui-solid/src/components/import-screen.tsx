/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-ternary, eslint/sort-imports, typescript/consistent-return, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, typescript/unbound-method -- Import screen composes status, transfer panels, result card, and danger zone for one screen model. */
import { Show, createEffect, createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import archiveFilesModule from "../lib/archive-files";
import chooseLazy from "../lib/choose-lazy";
import confirmDialogModule from "./confirm-dialog";
import domTypeGuards from "../lib/dom-guards";
import importScreenPanelsModule from "./import-screen-panels";
import type { ArchiveResult } from "../lib/archive-export-run";
import assignLocation from "../lib/navigation";
import routesModule from "../lib/routes";
import useArchiveExport from "../lib/use-archive-export";
import useArchiveImport from "../lib/use-archive-import";
import useClearAppData from "../lib/use-clear-app-data";
import useOperationStatus from "../lib/use-operation-status";
import archiveGlyphsModule from "./archive-glyphs";

interface ImportScreenProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadingCollections: boolean;
  readonly loadingShowcases?: boolean;
  readonly showcases?: readonly DomainTypes.Showcase[];
  readonly showcasesError?: string;
}

interface ImportStatusProperties {
  readonly busyMessage: string;
  readonly collectionsError: string;
  readonly error: string;
  readonly isBusy: boolean;
  readonly isTransferring: boolean;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly showcasesError: string;
}

interface TransferProgressProperties {
  readonly archiveName: string;
  readonly collectionCount: number;
  readonly exporting: boolean;
  readonly importing: boolean;
  readonly showcaseCount: number;
  readonly uploadProgress:
    | { readonly percent: number | undefined; readonly phase: string }
    | undefined;
}

interface ImportPanelScrollState {
  readonly panelScrollRef: { current?: LockedHTMLDivElement };
  readonly scrollFadeClass: string;
  readonly updatePanelScrollFades: () => void;
}

interface ImportScrollDependencies {
  readonly archiveResult: ArchiveResult | undefined;
  readonly collectionsLength: number;
  readonly error: string;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly selectedExportCollectionIdsLength: number;
  readonly selectedExportShowcaseIdsLength: number;
  readonly showcasesLength: number;
}

const { TransferProgressOverlay, ArchiveResultCard } = {
    ArchiveResultCard: function ArchiveResultCard(properties: {
      readonly collectionCount: number;
      readonly result: ArchiveResult;
    }): JSX.Element {
      const omittedShowcases = (): readonly string[] | undefined =>
        properties.result.omittedShowcases;
      return (
        <section class="import-result" role="status">
          <span aria-hidden="true" class="import-result-glyph">
            <archiveGlyphsModule.ArchiveGlyph />
          </span>
          <div class="import-result-copy">
            <h2>Your archive is ready</h2>
            <p class="import-result-file">{properties.result.exported}</p>
            <Show when={properties.result.path}>
              {(path) => <p class="import-result-meta">Saved to {path()}</p>}
            </Show>
            <p class="import-result-meta">
              Collections included:{" "}
              {properties.result.selectedCount ?? properties.collectionCount} ·
              Showcases included: {properties.result.selectedShowcaseCount ?? 0}
            </p>
            <Show
              when={
                omittedShowcases() !== undefined &&
                omittedShowcases()?.length !== 0
              }
            >
              <p class="warning-text">
                Omitted showcases (they use notes outside the selection):{" "}
                {(omittedShowcases() ?? []).join(", ")}
              </p>
            </Show>
          </div>
        </section>
      );
    },
    TransferProgressOverlay: function TransferProgressOverlay(
      properties: TransferProgressProperties,
    ): JSX.Element {
      const isUploading = (): boolean => {
          return (
            properties.importing &&
            properties.uploadProgress?.phase === "uploading" &&
            Number.isInteger(properties.uploadProgress.percent)
          );
        },
        progressDetail = (): string => {
          if (properties.exporting) {
            return "Packing the selected records...";
          }
          if (properties.uploadProgress?.phase === "processing") {
            return "Upload complete. Processing on server...";
          }
          return "Working...";
        };
      return (
        <div
          aria-label={
            properties.importing
              ? "Importing archive"
              : "Preparing archive export"
          }
          aria-live="polite"
          aria-modal="true"
          class="import-progress-overlay"
          role="alertdialog"
        >
          <div class="import-progress-card">
            <span
              aria-hidden="true"
              class="scrape-spinner import-progress-spinner"
            />
            <p class="import-progress-title">
              {properties.importing
                ? "Importing archive..."
                : "Preparing export..."}
            </p>
            <Show when={properties.importing && properties.archiveName}>
              <p class="muted import-progress-detail">
                {properties.archiveName}
              </p>
            </Show>
            <Show when={properties.exporting}>
              <p class="muted import-progress-detail">
                {properties.collectionCount} collection(s),{" "}
                {properties.showcaseCount} showcase(s) selected
              </p>
            </Show>
            <Show
              fallback={
                <p class="muted import-progress-detail">{progressDetail()}</p>
              }
              when={isUploading()}
            >
              <div class="import-progress-meter">
                <progress
                  aria-label="Upload progress"
                  max="100"
                  value={properties.uploadProgress?.percent ?? 0}
                />
                <span class="muted">
                  {properties.uploadProgress?.percent}% uploaded
                </span>
              </div>
            </Show>
          </div>
        </div>
      );
    },
  },
  { CATALOG_ROUTES } = routesModule,
  { formatOperationLabel } = archiveFilesModule,
  { ImportArchivePanel, ExportArchivePanel } = importScreenPanelsModule,
  { useConfirmation } = confirmDialogModule,
  summaryValue = function summaryValue(
    isLoading: boolean,
    count: number,
  ): string | number {
    return isLoading ? "—" : count;
  },
  clearDataLabel = function clearDataLabel(isClearingData: boolean): string {
    return isClearingData ? "Deleting data..." : "Delete current data";
  },
  scrollFadeClassFor = function scrollFadeClassFor(
    canScrollUp: boolean,
    canScrollDown: boolean,
  ): string {
    let fadeClass = "";
    if (canScrollUp && canScrollDown) {
      fadeClass = " import-panel-scroll--fade-both";
    } else if (canScrollUp) {
      fadeClass = " import-panel-scroll--fade-top";
    } else if (canScrollDown) {
      fadeClass = " import-panel-scroll--fade-bottom";
    }
    return fadeClass;
  },
  updateImportScrollState = function updateImportScrollState(
    element:
      | {
          readonly clientHeight: number;
          readonly scrollHeight: number;
          readonly scrollTop: number;
        }
      | undefined,
    setCanScrollUp: (canScroll: boolean) => void,
    setCanScrollDown: (canScroll: boolean) => void,
  ): void {
    if (!element) {
      setCanScrollUp(false);
      setCanScrollDown(false);
      return;
    }
    setCanScrollUp(element.scrollTop > 1);
    setCanScrollDown(
      element.scrollHeight - element.clientHeight - element.scrollTop > 1,
    );
  },
  useImportScreenScroll = function useImportScreenScroll(
    dependencies: () => ImportScrollDependencies,
  ): ImportPanelScrollState {
    const [canScrollUp, setCanScrollUp] = createSignal(false),
      [canScrollDown, setCanScrollDown] = createSignal(false),
      panelScrollReference: { current?: LockedHTMLDivElement } = {},
      updatePanelScrollFades = function updatePanelScrollFades(): void {
        updateImportScrollState(
          panelScrollReference.current,
          setCanScrollUp,
          setCanScrollDown,
        );
      };

    createEffect(dependencies, () => {
      updatePanelScrollFades();
      const timer = setTimeout(updatePanelScrollFades, 0),
        element = panelScrollReference.current,
        observer = (function createObserver(): ResizeObserver | undefined {
          if (element && typeof ResizeObserver !== "undefined") {
            const created = new ResizeObserver(updatePanelScrollFades);
            created.observe(domTypeGuards.requireElement(element));
            return created;
          }
          return undefined;
        })();
      return (): void => {
        clearTimeout(timer);
        observer?.disconnect();
      };
    });

    return {
      panelScrollRef: panelScrollReference,
      get scrollFadeClass(): string {
        return scrollFadeClassFor(canScrollUp(), canScrollDown());
      },
      updatePanelScrollFades,
    };
  },
  ImportHeader = function ImportHeader(properties: {
    readonly collectionsSummary: string | number;
    readonly showcasesSummary: string | number;
  }): JSX.Element {
    return (
      <header class="import-head">
        <div class="import-head-copy">
          <p class="eyebrow">Archive Import and Export</p>
          <h1>Move your archive in and out</h1>
          <p class="import-lede">
            One .zip carries your collections, your showcases, and only the
            pictures they reference. An import can replace data, so export a
            copy first if you need one.
          </p>
        </div>
        <dl aria-label="Current catalog" class="import-facts">
          <div class="import-fact">
            <dt>Collections</dt>
            <dd>{properties.collectionsSummary}</dd>
          </div>
          <div class="import-fact">
            <dt>Showcases</dt>
            <dd>{properties.showcasesSummary}</dd>
          </div>
          <div class="import-fact">
            <dt>Archive</dt>
            <dd>.zip</dd>
          </div>
        </dl>
      </header>
    );
  },
  ImportStatusLines = function ImportStatusLines(
    properties: ImportStatusProperties,
  ): JSX.Element {
    return (
      <>
        <Show when={properties.loadingCollections}>
          <p class="import-status-line">Loading collections…</p>
        </Show>
        <Show when={properties.collectionsError.length > 0}>
          <p class="error-text">{properties.collectionsError}</p>
        </Show>
        <Show when={properties.loadingShowcases}>
          <p class="import-status-line">Loading showcases…</p>
        </Show>
        <Show when={properties.showcasesError.length > 0}>
          <p class="error-text">{properties.showcasesError}</p>
        </Show>
        <Show when={properties.isBusy && !properties.isTransferring}>
          <p class="warning-text">{properties.busyMessage}</p>
        </Show>
        <Show when={properties.error.length > 0}>
          <p class="error-text" role="alert">
            {properties.error}
          </p>
        </Show>
      </>
    );
  },
  ImportDangerCard = function ImportDangerCard(properties: {
    readonly clearingData: boolean;
    readonly isBusy: boolean;
    readonly onClearData: () => void;
  }): JSX.Element {
    return (
      <section class="import-danger-card">
        <div class="import-danger-copy">
          <p class="eyebrow">Danger zone</p>
          <h2>Start over with an empty catalog</h2>
          <p>
            Deletes every collection, showcase, and picture stored in this app.
            Export an archive first if you may want them back.
          </p>
        </div>
        <button
          class="button button-danger-soft"
          disabled={properties.clearingData || properties.isBusy}
          onClick={(): void => {
            properties.onClearData();
          }}
          type="button"
        >
          {clearDataLabel(properties.clearingData)}
        </button>
      </section>
    );
  },
  // eslint-disable-next-line max-lines-per-function -- The Import screen wires transfers, operation polling, scroll fades and confirmation in one model.
  ImportScreen = function ImportScreen(
    properties: ImportScreenProperties,
  ): JSX.Element {
    const [error, setError] = createSignal(""),
      [archiveResult, setArchiveResult] = createSignal<
        ArchiveResult | undefined
      >(),
      [submittingArchive, setSubmittingArchive] = createSignal(false),
      [exportingArchive, setExportingArchive] = createSignal(false),
      { confirm: requestConfirmation, dialog: confirmDialog } =
        useConfirmation(),
      isTransferring = (): boolean => submittingArchive() || exportingArchive(),
      clearResult = function clearResult(): void {
        setArchiveResult(undefined);
      },
      setErrorValue = setError,
      operationStatus = useOperationStatus(isTransferring),
      isBusy = (): boolean => operationStatus().isBusy,
      busyMessage = (): string => {
        const isServerBusy = isBusy();
        return chooseLazy(
          isServerBusy,
          () =>
            `This action is unavailable while ${formatOperationLabel(operationStatus().currentOperation)} is in progress.`,
          () => "",
        );
      },
      importTransfer = useArchiveImport({
        busyMessage,
        isBusy,
        onClearResult: clearResult,
        onImported: (): void => {
          clearResult();
          assignLocation(CATALOG_ROUTES.collections);
        },
        requestConfirmation,
        setError: setErrorValue,
        setSubmittingArchive,
        submittingArchive,
      }),
      exportTransfer = useArchiveExport({
        busyMessage,
        collections: () => properties.collections,
        exportingArchive,
        isBusy,
        onClearResult: clearResult,
        onExported: (result): void => {
          setArchiveResult(() => result);
        },
        setError: setErrorValue,
        setExportingArchive,
        showcases: () => properties.showcases ?? [],
      }),
      clearDataModel = useClearAppData({
        busyMessage,
        isBusy,
        onClearResult: clearResult,
        requestConfirmation,
        setError: setErrorValue,
      }),
      scroll = useImportScreenScroll(() => {
        return {
          archiveResult: archiveResult(),
          collectionsLength: properties.collections.length,
          error: error(),
          loadingCollections: properties.loadingCollections,
          loadingShowcases: properties.loadingShowcases ?? false,
          selectedExportCollectionIdsLength:
            exportTransfer.selectedExportCollectionIds.length,
          selectedExportShowcaseIdsLength:
            exportTransfer.selectedExportShowcaseIds.length,
          showcasesLength: (properties.showcases ?? []).length,
        };
      }),
      collectionsSummary = createMemo(() => {
        return summaryValue(
          properties.loadingCollections,
          properties.collections.length,
        );
      }),
      showcasesSummary = createMemo(() => {
        return summaryValue(
          properties.loadingShowcases ?? false,
          (properties.showcases ?? []).length,
        );
      }),
      visibleArchiveResult = createMemo(() => {
        const result = archiveResult();
        if (
          result === undefined ||
          result.exported === undefined ||
          result.exported === ""
        ) {
          return;
        }
        return result;
      });

    return (
      <section class="screen-stack narrow-stack import-screen">
        {confirmDialog}
        <div class="panel import-panel">
          <div
            class={`import-panel-scroll${scroll.scrollFadeClass}`}
            onScroll={scroll.updatePanelScrollFades}
            ref={(element: LockedHTMLDivElement | null): void => {
              scroll.panelScrollRef.current = element ?? undefined;
            }}
          >
            <ImportHeader
              collectionsSummary={collectionsSummary()}
              showcasesSummary={showcasesSummary()}
            />
            <ImportStatusLines
              busyMessage={busyMessage()}
              collectionsError={properties.collectionsError}
              error={error()}
              isBusy={isBusy()}
              isTransferring={isTransferring()}
              loadingCollections={properties.loadingCollections}
              loadingShowcases={properties.loadingShowcases ?? false}
              showcasesError={properties.showcasesError ?? ""}
            />
            <div class="import-grid">
              <ImportArchivePanel busy={isBusy()} transfer={importTransfer} />
              <ExportArchivePanel
                busy={isBusy()}
                collections={properties.collections}
                showcases={properties.showcases ?? []}
                transfer={exportTransfer}
              />
            </div>
            <Show when={visibleArchiveResult()}>
              {(result) => {
                return (
                  <ArchiveResultCard
                    collectionCount={properties.collections.length}
                    result={result()}
                  />
                );
              }}
            </Show>
            <ImportDangerCard
              clearingData={clearDataModel.clearingData}
              isBusy={isBusy()}
              onClearData={(): void => {
                void clearDataModel.clearData();
              }}
            />
          </div>
        </div>
        <Show when={isTransferring()}>
          <TransferProgressOverlay
            archiveName={importTransfer.archiveSource?.name ?? ""}
            collectionCount={exportTransfer.selectedExportCollectionIds.length}
            exporting={exportingArchive()}
            importing={submittingArchive()}
            showcaseCount={exportTransfer.selectedExportShowcaseIds.length}
            uploadProgress={importTransfer.archiveUploadProgress}
          />
        </Show>
      </section>
    );
  };

export default ImportScreen;
