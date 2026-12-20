import { useRef, useState } from "react";
import type {
  DragEvent as ReactDragEvent,
  FormEvent as ReactFormEvent,
} from "react";
import { importArchive } from "./api";
import { getDroppedArchiveFile, isArchiveFile } from "./archiveFiles";
import { clearAllTableStates } from "./notesTableState";
import { errorMessage } from "./errors";
import type { ConfirmationOptions } from "../types/ui";
import type { UploadProgressEvent } from "../types/api";

interface UseArchiveImportOptions {
  busyMessage: string;
  isBusy: boolean;
  /** Drops a result card from an earlier export, which a new import makes stale. */
  onClearResult: () => void;
  onImported: () => void;
  requestConfirmation: (options: ConfirmationOptions) => Promise<boolean>;
  setError: (message: string) => void;
  /** The screen owns the transfer flags so its operation poll can follow them. */
  setSubmittingArchive: (submitting: boolean) => void;
  submittingArchive: boolean;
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
export const useArchiveImport = function useArchiveImport({
  isBusy,
  busyMessage,
  onClearResult,
  onImported,
  requestConfirmation,
  setError,
  setSubmittingArchive,
  submittingArchive,
}: UseArchiveImportOptions) {
  const archiveInputRef = useRef<HTMLInputElement>(null),
    [archiveSource, setArchiveSource] = useState<File | undefined>(undefined),
    [importMode, setImportMode] = useState("replace"),
    [archiveDropActive, setArchiveDropActive] = useState(false),
    [archiveUploadProgress, setArchiveUploadProgress] = useState<
      UploadProgressEvent | undefined
    >(undefined);

  let chooseArchive = function chooseArchive(file: File | undefined) {
      setArchiveSource(file);
      onClearResult();
      setError("");
    },
    openFilePicker = function openFilePicker() {
      if (!isBusy) {
        archiveInputRef.current?.click();
      }
    },
    clearArchive = function clearArchive() {
      chooseArchive(undefined);

      if (archiveInputRef.current) {
        archiveInputRef.current.value = "";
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

      const isReplace = importMode === "replace";
      let confirmed, titleValue, bodyValue;

      if (isReplace) {
        titleValue = "Importing an archive will replace ALL current data.";
      } else {
        titleValue =
          "Importing an archive will replace collections that exist in the archive (by name).";
      }

      if (isReplace) {
        bodyValue =
          "Collections, showcases, and pictures missing from the archive will be deleted. Continue?";
      } else {
        bodyValue =
          "Collections missing from the archive stay untouched. Continue?";
      }
      confirmed = await requestConfirmation({
        body: bodyValue,
        confirmLabel: "Import",
        title: titleValue,
      });

      if (!confirmed) {
        return;
      }

      setSubmittingArchive(true);
      setArchiveUploadProgress(undefined);
      setError("");
      onClearResult();

      try {
        await importArchive(
          archiveSource,
          setArchiveUploadProgress,
          importMode,
        );
        // Import renumbers collections, so the saved per-collection table
        // Structure no longer names the same collections. Drop it before the
        // Reload picks the new ids up.
        clearAllTableStates();
        onImported();
      } catch (importError: unknown) {
        setError(errorMessage(importError));
      }
      setSubmittingArchive(false);
      setArchiveUploadProgress(undefined);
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
      archiveInputRef,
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
