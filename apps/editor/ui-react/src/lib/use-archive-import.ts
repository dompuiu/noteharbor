import {
  type DragEvent as ReactDragEvent,
  type FormEvent as ReactFormEvent,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import archiveFilesModule from "./archive-files";
import errorsModule from "./errors";
import notesTableStateModule from "./notes-table-state";

interface UseArchiveImportOptions {
  busyMessage: string;
  isBusy: boolean;
  /** Drops a result card from an earlier export, which a new import makes stale. */
  onClearResult: () => void;
  onImported: () => void;
  requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  setError: (message: string) => void;
  /** The screen owns the transfer flags so its operation poll can follow them. */
  setSubmittingArchive: (isSubmitting: boolean) => void;
  submittingArchive: boolean;
}

interface ArchiveImportRun {
  archiveSource: File;
  importMode: string;
  onClearResult: () => void;
  onImported: () => void;
  setArchiveUploadProgress: (
    progress: ApiTypes.UploadProgressEvent | undefined,
  ) => void;
  setError: (message: string) => void;
  setSubmittingArchive: (isSubmitting: boolean) => void;
}

interface ConfirmedArchiveImportRun extends ArchiveImportRun {
  requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
}

interface ArchiveDropHandlers {
  onBlur: () => void;
  onDragEnter: (event: ReactDragEvent<HTMLDivElement>) => void;
  onDragLeave: (event: ReactDragEvent<HTMLDivElement>) => void;
  onDragOver: (event: ReactDragEvent<HTMLDivElement>) => void;
  onDrop: (event: ReactDragEvent<HTMLDivElement>) => void;
  onFocus: () => void;
}

// The import half of the Import screen. It owns the chosen archive, the mode
// (replace or merge), the upload progress and the drop-zone state, and runs
// The confirmed import. The screen owns the error line so an import failure
// And an export failure share one place on the panel.
const { getDroppedArchiveFile, isArchiveFile } = archiveFilesModule,
  { clearAllTableStates } = notesTableStateModule,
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
  runArchiveImport = async function runArchiveImport(
    run: ArchiveImportRun,
  ): Promise<void> {
    startArchiveImport(run);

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
  useArchiveImport = function useArchiveImport({
    isBusy,
    busyMessage,
    onClearResult,
    onImported,
    requestConfirmation,
    setError,
    setSubmittingArchive,
    submittingArchive,
  }: UseArchiveImportOptions) {
    const archiveInputReference = useRef<HTMLInputElement>(null),
      [archiveSource, setArchiveSource] = useState<File | undefined>(),
      [importMode, setImportMode] = useState("replace"),
      [archiveDropActive, setArchiveDropActive] = useState(false),
      [archiveUploadProgress, setArchiveUploadProgress] = useState<
        ApiTypes.UploadProgressEvent | undefined
      >(),
      chooseArchive = function chooseArchive(file?: File) {
        setArchiveSource(file);
        onClearResult();
        setError("");
      },
      openFilePicker = function openFilePicker() {
        if (!isBusy) {
          archiveInputReference.current?.click();
        }
      },
      clearArchive = function clearArchive() {
        chooseArchive();

        if (archiveInputReference.current) {
          archiveInputReference.current.value = "";
        }
      },
      submitImport = async function submitImport(
        event: ReactFormEvent<HTMLFormElement>,
      ) {
        event.preventDefault();

        if (!archiveSource) {
          setError("Choose a .zip archive before importing.");
          return;
        }

        if (isBusy) {
          setError(busyMessage);
          return;
        }

        await confirmAndRunArchiveImport({
          archiveSource,
          importMode,
          onClearResult,
          onImported,
          requestConfirmation,
          setArchiveUploadProgress,
          setError,
          setSubmittingArchive,
        });
      },
      handleDragEnter = function handleDragEnter(
        event: ReactDragEvent<HTMLDivElement>,
      ) {
        event.preventDefault();
        setArchiveDropActive(true);
      },
      handleDragOver = function handleDragOver(
        event: ReactDragEvent<HTMLDivElement>,
      ) {
        event.preventDefault();
        setArchiveDropActive(true);
      },
      handleDragLeave = function handleDragLeave(
        event: ReactDragEvent<HTMLDivElement>,
      ) {
        // Moving between the zone's own children fires a leave; the pointer is
        // Still inside, so the highlight stays.
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        ) {
          return;
        }

        setArchiveDropActive(false);
      },
      handleDrop = function handleDrop(event: ReactDragEvent<HTMLDivElement>) {
        event.preventDefault();
        setArchiveDropActive(false);

        if (isBusy) {
          return;
        }

        const droppedFile = getDroppedArchiveFile(event);

        if (droppedFile) {
          chooseArchive(droppedFile);
        }
      },
      handlePickerChange = function handlePickerChange(
        event: ReactFormEvent<HTMLInputElement>,
      ) {
        const file = event.currentTarget.files?.[0] ?? undefined;

        if (isArchiveFile(file)) {
          chooseArchive(file);
        }
      };

    {
      const dropHandlers: ArchiveDropHandlers = {
        onBlur: () => setArchiveDropActive(false),
        onDragEnter: handleDragEnter,
        onDragLeave: handleDragLeave,
        onDragOver: handleDragOver,
        onDrop: handleDrop,
        onFocus: () => setArchiveDropActive(true),
      };

      return {
        archiveDropActive,
        archiveInputRef: archiveInputReference,
        archiveSource,
        archiveUploadProgress,
        clearArchive,
        dropHandlers,
        handlePickerChange,
        importMode,
        openFilePicker,
        setImportMode,
        submitImport,
        submittingArchive,
      };
    }
  };

export default useArchiveImport;
