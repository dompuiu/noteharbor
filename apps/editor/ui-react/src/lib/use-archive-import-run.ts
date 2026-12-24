import type ApiTypes from "../types/api";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import errorsModule from "./errors";
import notesTableStateModule from "./notes-table-state";

interface ArchiveImportRun {
  readonly archiveSource: LockedFile;
  readonly importMode: string;
  readonly onClearResult: () => void;
  readonly onImported: () => void;
  readonly setArchiveUploadProgress: (
    progress: ApiTypes.UploadProgressEvent | undefined,
  ) => void;
  readonly setError: (message: string) => void;
  readonly setSubmittingArchive: (isSubmitting: boolean) => void;
}

interface ConfirmedArchiveImportRun extends ArchiveImportRun {
  readonly requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
}

interface ArchiveSubmitContext {
  readonly archiveDropState: {
    readonly setArchiveUploadProgress: (
      progress: ApiTypes.UploadProgressEvent | undefined,
    ) => void;
  };
  readonly archiveSource: LockedFile | undefined;
  readonly busyMessage: string;
  readonly importMode: string;
  readonly isBusy: boolean;
  readonly onClearResult: () => void;
  readonly onImported: () => void;
  readonly requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  readonly setError: (message: string) => void;
  readonly setSubmittingArchive: (isSubmitting: boolean) => void;
}

const { clearAllTableStates } = notesTableStateModule,
  { errorMessage } = errorsModule,
  { importArchive } = apiModule,
  archiveImportConfirmation = function archiveImportConfirmation(
    importMode: string,
  ): { body: string; title: string } {
    if (importMode === "replace") {
      return {
        body: "Collections, showcases, and pictures missing from the archive will be deleted. Continue?",
        title: "Importing an archive will replace ALL current data.",
      };
    }
    return {
      body: "Collections missing from the archive stay untouched. Continue?",
      title:
        "Importing an archive will replace collections that exist in the archive (by name).",
    };
  },
  startArchiveImport = function startArchiveImport(
    run: ArchiveImportRun,
  ): void {
    run.setSubmittingArchive(true);
    run.setArchiveUploadProgress(undefined);
    run.setError("");
    run.onClearResult();
  },
  finishArchiveImport = function finishArchiveImport(
    run: ArchiveImportRun,
  ): void {
    run.setSubmittingArchive(false);
    run.setArchiveUploadProgress(undefined);
  },
  executeArchiveImport = async function executeArchiveImport(
    run: ArchiveImportRun,
  ): Promise<void> {
    try {
      await importArchive(
        run.archiveSource,
        run.setArchiveUploadProgress,
        run.importMode,
      );
      // Import renumbers collections, so the saved per-collection table
      // Structure no longer names the same collections. Drop it before the
      // Reload picks the new ids up.
      clearAllTableStates();
      run.onImported();
    } catch (importError: unknown) {
      run.setError(errorMessage(importError));
    }
  },
  runArchiveImport = async function runArchiveImport(
    run: ArchiveImportRun,
  ): Promise<void> {
    startArchiveImport(run);
    await executeArchiveImport(run);
    finishArchiveImport(run);
  },
  confirmAndRunArchiveImport = async function confirmAndRunArchiveImport(
    options: ConfirmedArchiveImportRun,
  ): Promise<void> {
    const confirmation = archiveImportConfirmation(options.importMode),
      confirmed = await options.requestConfirmation({
        body: confirmation.body,
        confirmLabel: "Import",
        title: confirmation.title,
      });
    if (!confirmed) {
      return;
    }
    await runArchiveImport(options);
  },
  createConfirmedRun = function createConfirmedRun(
    context: ArchiveSubmitContext,
    archiveSource: LockedFile,
  ): ConfirmedArchiveImportRun {
    return {
      archiveSource,
      importMode: context.importMode,
      onClearResult: context.onClearResult,
      onImported: context.onImported,
      requestConfirmation: context.requestConfirmation,
      setArchiveUploadProgress:
        context.archiveDropState.setArchiveUploadProgress,
      setError: context.setError,
      setSubmittingArchive: context.setSubmittingArchive,
    };
  },
  submitArchiveImport = async function submitArchiveImport(
    context: ArchiveSubmitContext,
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    if (!context.archiveSource) {
      context.setError("Choose a .zip archive before importing.");
      return;
    }
    if (context.isBusy) {
      context.setError(context.busyMessage);
      return;
    }
    await confirmAndRunArchiveImport(
      createConfirmedRun(context, context.archiveSource),
    );
  },
  createArchiveSubmitHandler = function createArchiveSubmitHandler(
    context: ArchiveSubmitContext,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => Promise<void> {
    return async function submitImport(
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ): Promise<void> {
      await submitArchiveImport(context, event);
    };
  },
  archiveImportRunModule = {
    createArchiveSubmitHandler,
  };

export default archiveImportRunModule;
