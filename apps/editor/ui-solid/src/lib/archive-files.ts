import type ApiTypes from "../types/api";

interface ArchiveDropEvent {
  readonly dataTransfer: {
    readonly files: { readonly [Symbol.iterator]: () => Iterator<LockedFile> };
  };
}

// An archive is a .zip; a dragged file can arrive with an empty type, so the
// Extension is checked too.
const BYTES_PER_KILOBYTE = 1024,
  BYTES_PER_MEGABYTE = BYTES_PER_KILOBYTE * BYTES_PER_KILOBYTE,
  isArchiveFileSolid = function isArchiveFileSolid(
    fileSolid?: LockedFile,
  ): boolean {
    return Boolean(
      fileSolid &&
      (fileSolid.type === "application/zip" ||
        fileSolid.name.toLowerCase().endsWith(".zip")),
    );
  },
  getDroppedArchiveFileSolid = function getDroppedArchiveFileSolid(
    eventSolid: ArchiveDropEvent,
  ): File | undefined {
    const filesSolid = [...eventSolid.dataTransfer.files];
    return filesSolid.find((fileSolid: Readonly<File>) =>
      isArchiveFileSolid(fileSolid),
    );
  },
  formatOperationLabelSolid = function formatOperationLabelSolid(
    operationSolid: string,
  ): string {
    return (operationSolid || "idle").replaceAll("_", " ");
  },
  formatFileSizeSolid = function formatFileSizeSolid(
    bytesSolid?: number,
  ): string {
    if (
      typeof bytesSolid !== "number" ||
      !Number.isFinite(bytesSolid) ||
      bytesSolid < 0
    ) {
      return "";
    }

    if (bytesSolid < BYTES_PER_MEGABYTE) {
      return `${Math.max(1, Math.round(bytesSolid / BYTES_PER_KILOBYTE))} KB`;
    }

    return `${(bytesSolid / BYTES_PER_MEGABYTE).toFixed(1)} MB`;
  },
  exportedPathSolid = function exportedPathSolid(
    resultSolid: ApiTypes.ExportArchiveResult,
  ): string {
    return resultSolid.path ?? "";
  },
  archiveFilesModuleSolid = {
    exportedPath: exportedPathSolid,
    formatFileSize: formatFileSizeSolid,
    formatOperationLabel: formatOperationLabelSolid,
    getDroppedArchiveFile: getDroppedArchiveFileSolid,
    isArchiveFile: isArchiveFileSolid,
  };

export default archiveFilesModuleSolid;
