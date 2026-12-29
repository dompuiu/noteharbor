/* oxlint-disable import/no-named-export -- Named type export rides beside the module default object. */
import type ApiTypes from "../types/api";
import apiModule from "./api";
import archiveFilesModule from "./archive-files";
import errorsModule from "./errors";

// What the result card reports: the exported file, where the desktop shell
// Saved it, and what the export left out.
interface ArchiveResult {
  readonly exported?: string;
  readonly omittedShowcases?: readonly string[];
  readonly path?: string;
  readonly selectedCount?: number;
  readonly selectedShowcaseCount?: number;
}

interface ArchiveExportRun {
  readonly blockedExportMessage: string;
  readonly busyMessage: string;
  readonly isBusy: boolean;
  readonly isExportBlocked: boolean;
  readonly onClearResult: () => void;
  readonly onExported: (result: ArchiveResult) => void;
  readonly selectedExportCollectionIds: readonly number[];
  readonly selectedExportShowcaseIds: readonly number[];
  readonly setError: (message: string) => void;
  readonly setExportingArchive: (isExporting: boolean) => void;
}

const { errorMessage } = errorsModule,
  { exportArchive } = apiModule,
  { exportedPath } = archiveFilesModule,
  validateExportRunSolid = function validateExportRunSolid(
    runSolid: ArchiveExportRun,
  ): string | undefined {
    if (runSolid.isBusy) {
      return runSolid.busyMessage;
    }

    if (runSolid.isExportBlocked) {
      return runSolid.blockedExportMessage;
    }

    return undefined;
  },
  beginArchiveExportSolid = function beginArchiveExportSolid(
    runSolid: ArchiveExportRun,
  ): void {
    runSolid.setExportingArchive(true);
    runSolid.setError("");
    runSolid.onClearResult();
  },
  exportSelectedArchiveSolid = async function exportSelectedArchiveSolid(
    runSolid: ArchiveExportRun,
  ): Promise<ApiTypes.ExportArchiveResult | undefined> {
    try {
      return await exportArchive(
        runSolid.selectedExportCollectionIds,
        runSolid.selectedExportShowcaseIds,
      );
    } catch (exportError: unknown) {
      runSolid.setError(errorMessage(exportError));
      return undefined;
    }
  },
  exportResultFromPayloadSolid = function exportResultFromPayloadSolid(
    payloadSolid: ApiTypes.ExportArchiveResult,
    collectionCountSolid: number,
    showcaseCountSolid: number,
  ): ArchiveResult {
    return {
      exported: payloadSolid.filename,
      omittedShowcases: payloadSolid.omittedShowcases,
      path: exportedPath(payloadSolid),
      selectedCount: collectionCountSolid,
      selectedShowcaseCount: showcaseCountSolid,
    };
  },
  finishArchiveExportSolid = async function finishArchiveExportSolid(
    runSolid: ArchiveExportRun,
  ): Promise<void> {
    const payloadSolid = await exportSelectedArchiveSolid(runSolid);

    // A missing payload means the desktop shell's save dialog was dismissed:
    // There is no file to report and nothing to explain.
    if (payloadSolid) {
      runSolid.onExported(
        exportResultFromPayloadSolid(
          payloadSolid,
          runSolid.selectedExportCollectionIds.length,
          runSolid.selectedExportShowcaseIds.length,
        ),
      );
    }

    runSolid.setExportingArchive(false);
  },
  runArchiveExportSolid = async function runArchiveExportSolid(
    runSolid: ArchiveExportRun,
  ): Promise<void> {
    const errorTextSolid = validateExportRunSolid(runSolid);

    if (errorTextSolid !== undefined && errorTextSolid !== "") {
      runSolid.setError(errorTextSolid);
      return;
    }

    beginArchiveExportSolid(runSolid);
    await finishArchiveExportSolid(runSolid);
  },
  archiveExportRunModuleSolid = {
    runArchiveExport: runArchiveExportSolid,
  };

export type { ArchiveResult };
export default archiveExportRunModuleSolid;
