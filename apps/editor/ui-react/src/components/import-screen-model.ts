"use no memo";

import useArchiveExport, {
  type ArchiveResult,
} from "../lib/use-archive-export";
import type DomainTypes from "../types/domain";
import archiveFilesModule from "../lib/archive-files";
import assignLocation from "../lib/navigation";
import chooseLazy from "../lib/choose-lazy";
import confirmDialogModule from "./confirm-dialog";
import importScreenLayoutPartsModule from "./import-screen-layout-parts";
import importScreenScrollModule from "./import-screen-scroll";
import routesModule from "../lib/routes";
import useArchiveImport from "../lib/use-archive-import";
import useClearAppData from "../lib/use-clear-app-data";
import useOperationStatus from "../lib/use-operation-status";
import { useState } from "react";

interface ImportScreenProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadingCollections: boolean;
  readonly showcases?: readonly DomainTypes.Showcase[];
  readonly showcasesError?: string;
  readonly loadingShowcases?: boolean;
}

interface ImportScreenResultState {
  readonly archiveResult: ArchiveResult | undefined;
  readonly clearResult: () => void;
  readonly setArchiveResult: (result: ArchiveResult | undefined) => void;
}

interface ImportScreenErrorState {
  readonly error: string;
  readonly setError: (message: string) => void;
}

interface ImportScreenTransferFlags {
  readonly exportingArchive: boolean;
  readonly isTransferring: boolean;
  readonly setExportingArchive: (isExporting: boolean) => void;
  readonly setSubmittingArchive: (isSubmitting: boolean) => void;
  readonly submittingArchive: boolean;
}

interface ImportScreenConfirmation {
  readonly confirmDialog: LockedReactNode;
  readonly requestConfirmation: (
    options: Parameters<
      ReturnType<typeof confirmDialogModule.useConfirmation>["confirm"]
    >[0],
  ) => Promise<boolean>;
}

type ImportScreenFlags = ImportScreenConfirmation &
  ImportScreenErrorState &
  ImportScreenResultState &
  ImportScreenTransferFlags;

interface ImportScreenStatus {
  readonly busyMessage: string;
  readonly isBusy: boolean;
  readonly isTransferring: boolean;
}

interface ImportScreenTransfers {
  readonly clearData: () => Promise<void>;
  readonly clearingData: boolean;
  readonly exportTransfer: ReturnType<typeof useArchiveExport>;
  readonly importTransfer: ReturnType<typeof useArchiveImport>;
}

interface ImportScreenSummaries {
  readonly clearDataButtonLabel: string;
  readonly collectionsSummary: string | number;
  readonly showcasesSummary: string | number;
}

type ImportScreenScroll = ReturnType<
  typeof importScreenScrollModule.useImportScreenScroll
>;

type ImportScreenModel = ImportScreenFlags &
  ImportScreenModelProperties &
  ImportScreenScroll &
  ImportScreenStatus &
  ImportScreenSummaries &
  ImportScreenTransfers;

interface ImportScreenModelProperties {
  readonly properties: ImportScreenProperties;
}

const { CATALOG_ROUTES } = routesModule,
  { formatOperationLabel } = archiveFilesModule,
  { clearDataLabel, summaryValue } = importScreenLayoutPartsModule,
  { useImportScreenScroll } = importScreenScrollModule,
  { useConfirmation } = confirmDialogModule,
  useImportScreenResultState =
    function useImportScreenResultState(): ImportScreenResultState {
      const [archiveResult, setArchiveResult] = useState<
          ArchiveResult | undefined
        >(),
        clearResult = function clearResult(): void {
          setArchiveResult(undefined);
        };
      return { archiveResult, clearResult, setArchiveResult };
    },
  useImportScreenErrorState =
    function useImportScreenErrorState(): ImportScreenErrorState {
      const [error, setError] = useState("");
      return { error, setError };
    },
  useImportScreenTransferFlags =
    function useImportScreenTransferFlags(): ImportScreenTransferFlags {
      const [submittingArchive, setSubmittingArchive] = useState(false),
        [exportingArchive, setExportingArchive] = useState(false);
      return {
        exportingArchive,
        isTransferring: submittingArchive || exportingArchive,
        setExportingArchive,
        setSubmittingArchive,
        submittingArchive,
      };
    },
  useImportScreenConfirmation =
    function useImportScreenConfirmation(): ImportScreenConfirmation {
      const { confirm: requestConfirmation, dialog: confirmDialog } =
        useConfirmation();
      return { confirmDialog, requestConfirmation };
    },
  useImportScreenFlags = function useImportScreenFlags(): ImportScreenFlags {
    const resultState = useImportScreenResultState(),
      errorState = useImportScreenErrorState(),
      transferFlags = useImportScreenTransferFlags(),
      confirmation = useImportScreenConfirmation();
    return { ...resultState, ...errorState, ...transferFlags, ...confirmation };
  },
  useImportScreenStatus = function useImportScreenStatus(
    flags: ImportScreenFlags,
  ): ImportScreenStatus {
    const operationStatus = useOperationStatus(flags.isTransferring),
      { isBusy } = operationStatus,
      busyMessage = chooseLazy(
        isBusy,
        () =>
          `This action is unavailable while ${formatOperationLabel(operationStatus.currentOperation)} is in progress.`,
        () => "",
      );
    return { busyMessage, isBusy, isTransferring: flags.isTransferring };
  },
  useImportImportTransfer = function useImportImportTransfer(
    flags: ImportScreenFlags,
    status: ImportScreenStatus,
  ): ImportScreenTransfers["importTransfer"] {
    return useArchiveImport({
      busyMessage: status.busyMessage,
      isBusy: status.isBusy,
      onClearResult: flags.clearResult,
      onImported: () => {
        flags.clearResult();
        assignLocation(CATALOG_ROUTES.collections);
      },
      requestConfirmation: flags.requestConfirmation,
      setError: flags.setError,
      setSubmittingArchive: flags.setSubmittingArchive,
      submittingArchive: flags.submittingArchive,
    });
  },
  useImportExportTransfer = function useImportExportTransfer(
    properties: ImportScreenProperties,
    flags: ImportScreenFlags,
    status: ImportScreenStatus,
  ): ImportScreenTransfers["exportTransfer"] {
    return useArchiveExport({
      busyMessage: status.busyMessage,
      collections: properties.collections,
      exportingArchive: flags.exportingArchive,
      isBusy: status.isBusy,
      onClearResult: flags.clearResult,
      onExported: flags.setArchiveResult,
      setError: flags.setError,
      setExportingArchive: flags.setExportingArchive,
      showcases: properties.showcases ?? [],
    });
  },
  useImportClearDataTransfer = function useImportClearDataTransfer(
    flags: ImportScreenFlags,
    status: ImportScreenStatus,
  ): Pick<ImportScreenTransfers, "clearData" | "clearingData"> {
    const { clearData, clearingData } = useClearAppData({
      busyMessage: status.busyMessage,
      isBusy: status.isBusy,
      onClearResult: flags.clearResult,
      requestConfirmation: flags.requestConfirmation,
      setError: flags.setError,
    });
    return { clearData, clearingData };
  },
  useImportScreenTransfers = function useImportScreenTransfers(
    properties: ImportScreenProperties,
    flags: ImportScreenFlags,
    status: ImportScreenStatus,
  ): ImportScreenTransfers {
    const importTransfer = useImportImportTransfer(flags, status),
      exportTransfer = useImportExportTransfer(properties, flags, status),
      clearState = useImportClearDataTransfer(flags, status);
    return {
      clearData: clearState.clearData,
      clearingData: clearState.clearingData,
      exportTransfer,
      importTransfer,
    };
  },
  useImportScreenSummaries = function useImportScreenSummaries(
    properties: ImportScreenProperties,
    isClearingData: boolean,
  ): ImportScreenSummaries {
    return {
      clearDataButtonLabel: clearDataLabel(isClearingData),
      collectionsSummary: summaryValue(
        properties.loadingCollections,
        properties.collections.length,
      ),
      showcasesSummary: summaryValue(
        properties.loadingShowcases ?? false,
        (properties.showcases ?? []).length,
      ),
    };
  },
  useImportScreenScrollState = function useImportScreenScrollState(
    properties: ImportScreenProperties,
    flags: ImportScreenFlags,
    transfers: ImportScreenTransfers,
  ): ImportScreenScroll {
    return useImportScreenScroll(properties, flags, transfers.exportTransfer);
  },
  buildImportScreenModel = function buildImportScreenModel(
    parts: {
      readonly flags: ImportScreenFlags;
      readonly scroll: ImportScreenScroll;
      readonly status: ImportScreenStatus;
      readonly summaries: ImportScreenSummaries;
      readonly transfers: ImportScreenTransfers;
    },
    properties: ImportScreenProperties,
  ): ImportScreenModel {
    return {
      ...parts.flags,
      ...parts.scroll,
      ...parts.status,
      ...parts.summaries,
      ...parts.transfers,
      properties,
    };
  },
  useImportScreenModel = function useImportScreenModel(
    properties: ImportScreenProperties,
  ): ImportScreenModel {
    const flags = useImportScreenFlags(),
      status = useImportScreenStatus(flags),
      transfers = useImportScreenTransfers(properties, flags, status),
      summaries = useImportScreenSummaries(properties, transfers.clearingData),
      scroll = useImportScreenScrollState(properties, flags, transfers),
      parts = { flags, scroll, status, summaries, transfers };
    return buildImportScreenModel(parts, properties);
  },
  importScreenModelModule = {
    useImportScreenModel,
  };

export default importScreenModelModule;
