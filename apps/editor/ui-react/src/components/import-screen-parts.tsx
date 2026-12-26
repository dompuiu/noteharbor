"use no memo";

import type { ComponentProps, JSX } from "react";
import ImportStatusLines from "./import-status-lines";
import importScreenLayoutPartsModule from "./import-screen-layout-parts";
import importScreenModelModule from "./import-screen-model";
import importScreenResultModule from "./import-screen-result";

type ImportScreenProperties = Parameters<
  typeof importScreenModelModule.useImportScreenModel
>[0];
type ImportScreenModel = ReturnType<
  typeof importScreenModelModule.useImportScreenModel
>;

const {
    ImportDangerCard,
    ImportHeader,
    ImportPanelFrame,
    ImportTransferPanels,
  } = importScreenLayoutPartsModule,
  { ArchiveResultCard, TransferProgressOverlay } = importScreenResultModule,
  buildImportStatusProperties = function buildImportStatusProperties(
    model: ImportScreenModel,
  ): ComponentProps<typeof ImportStatusLines> {
    const { properties } = model;
    return {
      busyMessage: model.busyMessage,
      collectionsError: properties.collectionsError,
      error: model.error,
      isBusy: model.isBusy,
      isTransferring: model.isTransferring,
      loadingCollections: properties.loadingCollections,
      loadingShowcases: properties.loadingShowcases ?? false,
      showcasesError: properties.showcasesError ?? "",
    };
  },
  ImportStatusSection = function ImportStatusSection(
    model: ImportScreenModel,
  ): JSX.Element {
    return <ImportStatusLines {...buildImportStatusProperties(model)} />;
  },
  ImportHeaderSection = function ImportHeaderSection(
    model: ImportScreenModel,
  ): JSX.Element {
    return (
      <ImportHeader
        collectionsSummary={model.collectionsSummary}
        showcasesSummary={model.showcasesSummary}
      />
    );
  },
  buildImportTransferProperties = function buildImportTransferProperties(
    model: ImportScreenModel,
  ): ComponentProps<typeof ImportTransferPanels> {
    const { properties } = model;
    return {
      busy: model.isBusy,
      collections: properties.collections,
      exportTransfer: model.exportTransfer,
      importTransfer: model.importTransfer,
      showcases: properties.showcases ?? [],
    };
  },
  ImportTransferSection = function ImportTransferSection(
    model: ImportScreenModel,
  ): JSX.Element {
    return <ImportTransferPanels {...buildImportTransferProperties(model)} />;
  },
  ImportArchiveResultSection = function ImportArchiveResultSection(
    model: ImportScreenModel,
  ): JSX.Element | undefined {
    const { archiveResult } = model;
    if (
      archiveResult === undefined ||
      archiveResult.exported === undefined ||
      archiveResult.exported === ""
    ) {
      return undefined;
    }
    return (
      <ArchiveResultCard
        collectionCount={model.properties.collections.length}
        result={archiveResult}
      />
    );
  },
  createClearDataHandler = function createClearDataHandler(
    clearData: () => Promise<void>,
  ): () => void {
    return function handleClearData(): void {
      void clearData();
    };
  },
  ImportDangerSection = function ImportDangerSection(
    model: ImportScreenModel,
  ): JSX.Element {
    return (
      <ImportDangerCard
        buttonLabel={model.clearDataButtonLabel}
        clearingData={model.clearingData}
        isBusy={model.isBusy}
        onClearData={createClearDataHandler(model.clearData)}
      />
    );
  },
  ImportScreenBody = function ImportScreenBody(
    model: ImportScreenModel,
  ): JSX.Element {
    return (
      <ImportPanelFrame
        onScroll={model.updatePanelScrollFades}
        panelScrollRef={model.panelScrollReference}
        scrollFadeClass={model.scrollFadeClass}
      >
        <ImportHeaderSection {...model} />
        <ImportStatusSection {...model} />
        <ImportTransferSection {...model} />
        <ImportArchiveResultSection {...model} />
        <ImportDangerSection {...model} />
      </ImportPanelFrame>
    );
  },
  buildTransferProgressProperties = function buildTransferProgressProperties(
    model: ImportScreenModel,
  ): ComponentProps<typeof TransferProgressOverlay> {
    return {
      archiveName: model.importTransfer.archiveSource?.name ?? "",
      collectionCount: model.exportTransfer.selectedExportCollectionIds.length,
      exporting: model.exportingArchive,
      importing: model.submittingArchive,
      showcaseCount: model.exportTransfer.selectedExportShowcaseIds.length,
      uploadProgress: model.importTransfer.archiveUploadProgress,
    };
  },
  ImportProgressSection = function ImportProgressSection(
    model: ImportScreenModel,
  ): JSX.Element | undefined {
    if (!model.isTransferring) {
      return undefined;
    }
    return (
      <TransferProgressOverlay {...buildTransferProgressProperties(model)} />
    );
  },
  ImportScreen = function ImportScreen(
    properties: ImportScreenProperties,
  ): JSX.Element {
    const model = importScreenModelModule.useImportScreenModel(properties);
    return (
      <section className="screen-stack narrow-stack import-screen">
        {model.confirmDialog}
        <ImportScreenBody {...model} />
        <ImportProgressSection {...model} />
      </section>
    );
  },
  importScreenPartsModule = {
    ImportScreen,
  };

export default importScreenPartsModule;
