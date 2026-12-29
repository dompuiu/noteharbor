/* oxlint-disable eslint/max-lines-per-function -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import type ApiTypes from "../types/api";
import requestModule from "./api-request";
import textValue from "./text";

const {
    handleResponse,
    postFormDataWithUploadProgress,
    request,
    wireNullable,
  } = requestModule,
  OBJECT_URL_REVOKE_DELAY_MS = 1000,
  isFileValueSolid = function isFileValueSolid(
    valueSolid: unknown,
  ): valueSolid is File | Blob {
    return (
      (typeof File !== "undefined" && valueSolid instanceof File) ||
      (typeof Blob !== "undefined" && valueSolid instanceof Blob)
    );
  },
  archiveImportUrlSolid = function archiveImportUrlSolid(
    modeSolid: string,
  ): string {
    if (!modeSolid) {
      return "/api/archive/import";
    }
    const searchParametersSolid = new URLSearchParams({ mode: modeSolid });
    return `/api/archive/import?${searchParametersSolid.toString()}`;
  },
  importArchiveSolid = async function importArchiveSolid(
    fileSolid: LockedFile | Readonly<Blob>,
    onProgressSolid?: ApiTypes.UploadProgressHandler,
    modeSolid = "replace",
  ): Promise<unknown> {
    if (!isFileValueSolid(fileSolid)) {
      throw new Error("Choose a .zip archive before importing.");
    }

    const formDataSolid = new FormData();
    formDataSolid.append("file", fileSolid);

    return postFormDataWithUploadProgress(
      archiveImportUrlSolid(modeSolid),
      formDataSolid,
      onProgressSolid,
    );
  },
  exportArchiveSearchParametersSolid =
    function exportArchiveSearchParametersSolid(
      collectionIdsSolid?: readonly number[],
      showcaseIdsSolid?: readonly number[],
    ): string {
      const searchParametersSolid = new URLSearchParams();

      if (Array.isArray(collectionIdsSolid) && collectionIdsSolid.length > 0) {
        searchParametersSolid.set(
          "collectionIds",
          collectionIdsSolid.join(","),
        );
      }

      // An explicit showcase selection always travels so the server can tell
      // "no showcases" apart from the legacy "no showcase filter".
      if (Array.isArray(showcaseIdsSolid)) {
        searchParametersSolid.set("showcaseIds", showcaseIdsSolid.join(","));
      }

      searchParametersSolid.set("_ts", String(Date.now()));
      return searchParametersSolid.toString();
    },
  archiveDownloadFilenameSolid = function archiveDownloadFilenameSolid(
    responseSolid: LockedResponse,
  ): string {
    const contentDispositionSolid =
        responseSolid.headers.get("content-disposition") ?? "",
      filenameMatchSolid = /filename="?(?<filename>[^"]+)"?/i.exec(
        contentDispositionSolid,
      );
    let filenameSolid = filenameMatchSolid?.[1] ?? "";
    if (filenameSolid === "") {
      filenameSolid = "noteharbor-archive.zip";
    }
    return filenameSolid;
  },
  triggerArchiveDownloadSolid = function triggerArchiveDownloadSolid(
    blobSolid: Readonly<Blob>,
    responseSolid: LockedResponse,
  ): string {
    const filenameSolid = archiveDownloadFilenameSolid(responseSolid),
      objectUrlSolid = URL.createObjectURL(blobSolid),
      linkSolid = document.createElement("a");

    linkSolid.href = objectUrlSolid;
    linkSolid.download = filenameSolid;
    document.body.append(linkSolid);
    linkSolid.click();
    linkSolid.remove();
    setTimeout(() => {
      URL.revokeObjectURL(objectUrlSolid);
    }, OBJECT_URL_REVOKE_DELAY_MS);
    return filenameSolid;
  },
  parseOmittedHeaderSolid = function parseOmittedHeaderSolid(
    valueSolid: string,
  ): unknown {
    try {
      return JSON.parse(decodeURIComponent(valueSolid));
    } catch {
      return undefined;
    }
  },
  parseOmittedShowcasesSolid = function parseOmittedShowcasesSolid(
    valueSolid: string,
  ): readonly string[] {
    const parsedSolid = parseOmittedHeaderSolid(valueSolid);

    if (Array.isArray(parsedSolid)) {
      return parsedSolid.map((entrySolid) => textValue(entrySolid));
    }

    return [];
  },
  omittedShowcasesFromHeaderSolid = function omittedShowcasesFromHeaderSolid(
    responseSolid: LockedResponse,
  ): readonly string[] {
    const omittedHeaderSolid =
      responseSolid.headers.get("x-noteharbor-omitted-showcases") ?? "";

    if (omittedHeaderSolid === "") {
      return [];
    }

    return parseOmittedShowcasesSolid(omittedHeaderSolid);
  },
  archiveBrowserResultSolid = async function archiveBrowserResultSolid(
    responseSolid: LockedResponse,
  ): Promise<ApiTypes.ExportArchiveResult> {
    const blobSolid = await responseSolid.blob(),
      filenameSolid = triggerArchiveDownloadSolid(blobSolid, responseSolid),
      omittedShowcasesSolid = omittedShowcasesFromHeaderSolid(responseSolid);

    return { filename: filenameSolid, omittedShowcases: omittedShowcasesSolid };
  },
  exportArchiveBrowserSolid = async function exportArchiveBrowserSolid(
    collectionIdsSolid?: readonly number[],
    showcaseIdsSolid?: readonly number[],
  ): Promise<ApiTypes.ExportArchiveResult> {
    const querySolid = exportArchiveSearchParametersSolid(
        collectionIdsSolid,
        showcaseIdsSolid,
      ),
      responseSolid = await request(`/api/archive/export?${querySolid}`, {
        cache: "no-store",
      });

    if (!responseSolid.ok) {
      return handleResponse<ApiTypes.ExportArchiveResult>(responseSolid);
    }

    return archiveBrowserResultSolid(responseSolid);
  },
  // The desktop shell owns a real file system: it asks for a destination with
  // The OS save dialog and writes the archive there, so no browser download
  // Happens. An undefined result means the save dialog was cancelled.
  exportArchiveSolid = async function exportArchiveSolid(
    collectionIdsSolid?: readonly number[],
    showcaseIdsSolid?: readonly number[],
  ): Promise<ApiTypes.ExportArchiveResult | undefined> {
    const bridgeSolid = globalThis.noteHarborDesktop;

    if (bridgeSolid && typeof bridgeSolid.exportArchive === "function") {
      return (
        (await bridgeSolid.exportArchive(
          wireNullable(collectionIdsSolid),
          showcaseIdsSolid,
        )) ?? undefined
      );
    }

    return exportArchiveBrowserSolid(collectionIdsSolid, showcaseIdsSolid);
  },
  getOperationStatusSolid =
    async function getOperationStatusSolid(): Promise<ApiTypes.OperationStatus> {
      const responseSolid = await request("/api/operations/status");
      return handleResponse<ApiTypes.OperationStatus>(responseSolid);
    },
  clearAppDataSolid = async function clearAppDataSolid(): Promise<unknown> {
    const responseSolid = await request("/api/archive/data", {
      method: "DELETE",
    });

    return handleResponse<unknown>(responseSolid);
  },
  apiArchiveModuleSolid = {
    clearAppData: clearAppDataSolid,
    exportArchive: exportArchiveSolid,
    getOperationStatus: getOperationStatusSolid,
    importArchive: importArchiveSolid,
  };

export default apiArchiveModuleSolid;
