import type ApiTypes from "../types/api";
import apiModule from "./api";
import archiveFilesModule from "./archive-files";
import errorsModule from "./errors";

// What the result card reports: the exported file, where the desktop shell
// Saved it, and what the export left out.
interface ArchiveResult {
  readonly exported?: string;
  readonly path?: string;
  readonly selectedCount?: number;
  readonly selectedShowcaseCount?: number;
  readonly omittedShowcases?: readonly string[];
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
  validateExportRun = function validateExportRun(
    run: ArchiveExportRun,
  ): string | undefined {
    if (run.isBusy) {
      return run.busyMessage;
    }

    if (run.isExportBlocked) {
      return run.blockedExportMessage;
    }

    return undefined;
  },
  beginArchiveExport = function beginArchiveExport(
    run: ArchiveExportRun,
  ): void {
    run.setExportingArchive(true);
    run.setError("");
    run.onClearResult();
  },
  exportSelectedArchive = async function exportSelectedArchive(
    run: ArchiveExportRun,
  ): Promise<ApiTypes.ExportArchiveResult | undefined> {
    try {
      return await exportArchive(
        run.selectedExportCollectionIds,
        run.selectedExportShowcaseIds,
      );
    } catch (exportError: unknown) {
      run.setError(errorMessage(exportError));
      return undefined;
    }
  },
  exportResultFromPayload = function exportResultFromPayload(
    payload: ApiTypes.ExportArchiveResult,
    collectionCount: number,
    showcaseCount: number,
  ): ArchiveResult {
    return {
      exported: payload.filename,
      omittedShowcases: payload.omittedShowcases,
      path: exportedPath(payload),
      selectedCount: collectionCount,
      selectedShowcaseCount: showcaseCount,
    };
  },
  finishArchiveExport = async function finishArchiveExport(
    run: ArchiveExportRun,
  ): Promise<void> {
    const payload = await exportSelectedArchive(run);

    // A null payload means the desktop shell's save dialog was dismissed:
    // There is no file to report and nothing to explain.
    if (payload) {
      run.onExported(
        exportResultFromPayload(
          payload,
          run.selectedExportCollectionIds.length,
          run.selectedExportShowcaseIds.length,
        ),
      );
    }

    run.setExportingArchive(false);
  },
  runArchiveExport = async function runArchiveExport(
    run: ArchiveExportRun,
  ): Promise<void> {
    const errorText = validateExportRun(run);

    if (errorText !== undefined && errorText !== "") {
      run.setError(errorText);
      return;
    }

    beginArchiveExport(run);
    await finishArchiveExport(run);
  },
  archiveExportRunModule = {
    runArchiveExport,
  };

export default archiveExportRunModule;
