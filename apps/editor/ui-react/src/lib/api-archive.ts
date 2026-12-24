import type ApiTypes from "../types/api";
import formModule from "./api-form";
import requestModule from "./api-request";
import textValue from "./text";

const { isFileValue } = formModule,
  { handleResponse, postFormDataWithUploadProgress, request, wireNullable } =
    requestModule,
  OBJECT_URL_REVOKE_DELAY_MS = 1000,
  archiveImportUrl = function archiveImportUrl(mode: string): string {
    if (!mode) {
      return "/api/archive/import";
    }
    const searchParameters = new URLSearchParams({ mode });
    return `/api/archive/import?${searchParameters.toString()}`;
  },
  importArchive = async function importArchive(
    file: LockedFile | Readonly<Blob>,
    onProgress?: ApiTypes.UploadProgressHandler,
    mode = "replace",
  ): Promise<unknown> {
    if (!isFileValue(file)) {
      throw new Error("Choose a .zip archive before importing.");
    }

    const formData = new FormData();
    formData.append("file", file);

    return postFormDataWithUploadProgress(
      archiveImportUrl(mode),
      formData,
      onProgress,
    );
  },
  exportArchiveSearchParameters = function exportArchiveSearchParameters(
    collectionIds?: readonly number[],
    showcaseIds?: readonly number[],
  ): string {
    const searchParameters = new URLSearchParams();

    if (Array.isArray(collectionIds) && collectionIds.length > 0) {
      searchParameters.set("collectionIds", collectionIds.join(","));
    }

    // An explicit showcase selection always travels (even when empty, as an
    // Empty `showcaseIds` value meaning "no showcases") so the server can tell
    // "export no showcases" apart from the legacy "no showcase filter".
    if (Array.isArray(showcaseIds)) {
      searchParameters.set("showcaseIds", showcaseIds.join(","));
    }

    searchParameters.set("_ts", String(Date.now()));
    return searchParameters.toString();
  },
  archiveDownloadFilename = function archiveDownloadFilename(
    response: LockedResponse,
  ): string {
    const contentDisposition =
        response.headers.get("content-disposition") ?? "",
      filenameMatch = /filename="?(?<filename>[^"]+)"?/i.exec(
        contentDisposition,
      );
    let filename = filenameMatch?.[1] ?? "";
    if (filename === "") {
      filename = "noteharbor-archive.zip";
    }
    return filename;
  },
  triggerArchiveDownload = function triggerArchiveDownload(
    blob: Readonly<Blob>,
    response: LockedResponse,
  ): string {
    const filename = archiveDownloadFilename(response),
      objectUrl = URL.createObjectURL(blob),
      link = document.createElement("a");

    link.href = objectUrl;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, OBJECT_URL_REVOKE_DELAY_MS);
    return filename;
  },
  parseOmittedHeader = function parseOmittedHeader(value: string): unknown {
    try {
      return JSON.parse(decodeURIComponent(value));
    } catch {
      return undefined;
    }
  },
  parseOmittedShowcases = function parseOmittedShowcases(
    value: string,
  ): readonly string[] {
    const parsed = parseOmittedHeader(value);

    if (Array.isArray(parsed)) {
      return parsed.map((entry) => textValue(entry));
    }

    return [];
  },
  omittedShowcasesFromHeader = function omittedShowcasesFromHeader(
    response: LockedResponse,
  ): readonly string[] {
    const omittedHeader =
      response.headers.get("x-noteharbor-omitted-showcases") ?? "";

    // A filtered export reports the showcases it could not include because they
    // Reached notes outside the selection. The header is JSON, percent-encoded
    // By the server so a name stays header-safe.
    if (omittedHeader === "") {
      return [];
    }

    return parseOmittedShowcases(omittedHeader);
  },
  archiveBrowserResult = async function archiveBrowserResult(
    response: LockedResponse,
  ): Promise<ApiTypes.ExportArchiveResult> {
    const blob = await response.blob(),
      filename = triggerArchiveDownload(blob, response),
      omittedShowcases = omittedShowcasesFromHeader(response);

    return { filename, omittedShowcases };
  },
  exportArchiveBrowser = async function exportArchiveBrowser(
    collectionIds?: readonly number[],
    showcaseIds?: readonly number[],
  ): Promise<ApiTypes.ExportArchiveResult> {
    const query = exportArchiveSearchParameters(collectionIds, showcaseIds),
      response = await request(`/api/archive/export?${query}`, {
        cache: "no-store",
      });

    if (!response.ok) {
      return handleResponse<ApiTypes.ExportArchiveResult>(response);
    }

    return archiveBrowserResult(response);
  },
  // The desktop shell owns a real file system: it asks for a destination with
  // The OS save dialog and writes the archive there, so no browser download
  // Happens. An undefined result means the save dialog was cancelled and
  // Nothing was written; the browser build keeps the blob download and always
  // Returns a result.
  exportArchive = async function exportArchive(
    collectionIds?: readonly number[],
    showcaseIds?: readonly number[],
  ): Promise<ApiTypes.ExportArchiveResult | undefined> {
    const bridge = globalThis.noteHarborDesktop;

    if (bridge && typeof bridge.exportArchive === "function") {
      return (
        (await bridge.exportArchive(
          wireNullable(collectionIds),
          showcaseIds,
        )) ?? undefined
      );
    }

    return exportArchiveBrowser(collectionIds, showcaseIds);
  },
  getOperationStatus =
    async function getOperationStatus(): Promise<ApiTypes.OperationStatus> {
      const response = await request("/api/operations/status");
      return handleResponse<ApiTypes.OperationStatus>(response);
    },
  clearAppData = async function clearAppData(): Promise<unknown> {
    const response = await request("/api/archive/data", {
      method: "DELETE",
    });

    return handleResponse<unknown>(response);
  },
  apiArchiveModule = {
    clearAppData,
    exportArchive,
    getOperationStatus,
    importArchive,
  };

export default apiArchiveModule;
