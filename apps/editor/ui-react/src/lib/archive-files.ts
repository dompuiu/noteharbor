import type ApiTypes from "../types/api";

interface ArchiveDropEvent {
  readonly dataTransfer: {
    readonly files: { readonly [Symbol.iterator]: () => Iterator<LockedFile> };
  };
}

// An archive is a .zip, and the browser's MIME guess is not reliable enough to
// Trust alone: a file dragged from a file manager can arrive with an empty
// Type, and the extension is what the import expects.
const BYTES_PER_KILOBYTE = 1024,
  BYTES_PER_MEGABYTE = BYTES_PER_KILOBYTE * BYTES_PER_KILOBYTE,
  isArchiveFile = function isArchiveFile(file?: LockedFile): boolean {
    return Boolean(
      file &&
      (file.type === "application/zip" ||
        file.name.toLowerCase().endsWith(".zip")),
    );
  },
  // A drop can carry several files; the first archive among them is the one the
  // Import takes. Anything else on the drop is ignored.
  getDroppedArchiveFile = function getDroppedArchiveFile(
    event: ArchiveDropEvent,
  ): File | undefined {
    const files = [...event.dataTransfer.files];

    return (
      files.find((file: Readonly<File>) => isArchiveFile(file)) ?? undefined
    );
  },
  formatOperationLabel = function formatOperationLabel(
    operation: string,
  ): string {
    return (operation || "idle").replaceAll("_", " ");
  },
  // Sizes below a megabyte read in whole kilobytes, with a floor of 1 so a
  // Non-empty file never reads "0 KB". A negative or non-numeric size has no
  // Label at all.
  formatFileSize = function formatFileSize(bytes?: number): string {
    if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
      return "";
    }

    if (bytes < BYTES_PER_MEGABYTE) {
      return `${Math.max(1, Math.round(bytes / BYTES_PER_KILOBYTE))} KB`;
    }

    return `${(bytes / BYTES_PER_MEGABYTE).toFixed(1)} MB`;
  },
  // The desktop shell reports the file it saved; a browser download has no path.
  exportedPath = function exportedPath(
    result: ApiTypes.ExportArchiveResult,
  ): string {
    return result.path ?? "";
  },
  archiveFilesModule = {
    exportedPath,
    formatFileSize,
    formatOperationLabel,
    getDroppedArchiveFile,
    isArchiveFile,
  };

export default archiveFilesModule;
