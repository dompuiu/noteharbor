import { useRef, useState } from "react";
import type {
  DragEvent as ReactDragEvent,
  FormEvent as ReactFormEvent,
} from "react";
import { importArchive } from "./api";
import { getDroppedArchiveFile, isArchiveFile } from "./archiveFiles";
import { clearAllTableStates } from "./notesTableState";
import type { UploadProgressEvent } from "../types/api";

interface ConfirmOptions {
  body?: string;
  confirmLabel?: string;
  title: string;
}

interface UseArchiveImportOptions {
  busyMessage: string;
  isBusy: boolean;
  /** Drops a result card from an earlier export, which a new import makes stale. */
  onClearResult: () => void;
  onImported: () => void;
  requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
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
// the confirmed import. The screen owns the error line so an import failure
// and an export failure share one place on the panel.
export function useArchiveImport({
  isBusy,
  busyMessage,
  onClearResult,
  onImported,
  requestConfirmation,
  setError,
  setSubmittingArchive,
  submittingArchive,
}: UseArchiveImportOptions) {
  const archiveInputRef = useRef<HTMLInputElement>(null);
  const [archiveSource, setArchiveSource] = useState<File | null>(null);
  const [importMode, setImportMode] = useState("replace");
  const [archiveDropActive, setArchiveDropActive] = useState(false);
  const [archiveUploadProgress, setArchiveUploadProgress] =
    useState<UploadProgressEvent | null>(null);

  function chooseArchive(file: File | null) {
    setArchiveSource(file);
    onClearResult();
    setError("");
  }

  function openFilePicker() {
    if (!isBusy) {
      archiveInputRef.current?.click();
    }
  }

  function clearArchive() {
    chooseArchive(null);

    if (archiveInputRef.current) {
      archiveInputRef.current.value = "";
    }
  }

  async function submitImport(event: ReactFormEvent<HTMLFormElement>) {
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
    const confirmed = await requestConfirmation({
      title: isReplace
        ? "Importing an archive will replace ALL current data."
        : "Importing an archive will replace collections that exist in the archive (by name).",
      body: isReplace
        ? "Collections, showcases, and pictures missing from the archive will be deleted. Continue?"
        : "Collections missing from the archive stay untouched. Continue?",
      confirmLabel: "Import",
    });

    if (!confirmed) {
      return;
    }

    setSubmittingArchive(true);
    setArchiveUploadProgress(null);
    setError("");
    onClearResult();

    try {
      await importArchive(archiveSource, setArchiveUploadProgress, importMode);
      // Import renumbers collections, so the saved per-collection table
      // structure no longer names the same collections. Drop it before the
      // reload picks the new ids up.
      clearAllTableStates();
      onImported();
    } catch (importError: unknown) {
      setError(errorMessage(importError));
    } finally {
      setSubmittingArchive(false);
      setArchiveUploadProgress(null);
    }
  }

  function handleDragEnter(event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();
    setArchiveDropActive(true);
  }

  function handleDragOver(event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();
    setArchiveDropActive(true);
  }

  function handleDragLeave(event: ReactDragEvent<HTMLDivElement>) {
    // Moving between the zone's own children fires a leave; the pointer is
    // still inside, so the highlight stays.
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }

    setArchiveDropActive(false);
  }

  function handleDrop(event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();
    setArchiveDropActive(false);

    if (isBusy) {
      return;
    }

    const droppedFile = getDroppedArchiveFile(event);

    if (droppedFile) {
      chooseArchive(droppedFile);
    }
  }

  function handlePickerChange(event: ReactFormEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;

    if (isArchiveFile(file)) {
      chooseArchive(file);
    }
  }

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
    importMode,
    openFilePicker,
    setImportMode,
    submitImport,
    submittingArchive,
    handlePickerChange,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
