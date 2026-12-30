import type ApiTypes from "../types/api";
import PERCENT_SCALE from "./percent";
import textValue from "./text";
import wireModule from "./api-wire";

interface FetchRequestOptions {
  readonly body?: string | Readonly<FormData>;
  readonly cache?: RequestCache;
  readonly headers?: { readonly "Content-Type": string };
  readonly method?: string;
  readonly signal?: Readonly<AbortSignal>;
}

interface UploadProgressSource {
  readonly lengthComputable: boolean;
  readonly loaded: number;
  readonly total: number;
}

interface UploadXhrLike {
  readonly addEventListener: (type: string, listener: () => void) => void;
  readonly responseText: string;
  readonly status: number;
  readonly upload: {
    readonly addEventListener: (
      type: string,
      listener: (event: UploadProgressSource) => void,
    ) => void;
  };
}

const { normalizeWireValue: normalizePayload, wireNullable: nullablePayload } =
    wireModule,
  OK_STATUS = 200,
  REDIRECT_STATUS = 300,
  UNAVAILABLE_STATUS = 503,
  LARGE_NOTES_YIELD_THRESHOLD = 5000,
  headers = {
    "Content-Type": "application/json",
  },
  // The one translation from an HTTP status to the shell's connection vocabulary.
  // A 503 is the database-aware health signal (/api/health and the DB error
  // Handler); anything else the server answered is reported generically.
  statusReason = function statusReason(
    status: number,
  ): ApiTypes.ConnectionReason {
    if (status === UNAVAILABLE_STATUS) {
      return "database";
    }
    return "generic";
  },
  // A failed sendRequest carries why it failed so the shell can show the right
  // Connection message; the message itself falls back to the generic copy.
  isAbortFailure = function isAbortFailure(error: unknown): boolean {
    return (
      error !== null &&
      error !== undefined &&
      typeof error === "object" &&
      "name" in error &&
      (error as { name?: unknown }).name === "AbortError"
    );
  },
  failureError = function failureError(
    reason: ApiTypes.ConnectionReason,
    message?: string,
  ): ApiTypes.ApiError {
    let errorText = "Request failed.";
    if (message !== undefined && message !== "") {
      errorText = message;
    }
    const error = new Error(errorText) as ApiTypes.ApiError;
    Reflect.set(error, "reason", reason);
    return error;
  },
  // Every fetch goes through here, so a dead server reads the same whether it is
  // Found at boot, on a route change, or inside a screen's own load. An abort is
  // The caller's own timeout and stays a plain abort.
  isJsonObject = function isJsonObject(
    value: unknown,
  ): value is Record<string, unknown> {
    return value !== null && typeof value === "object";
  },
  coerceJsonRecord = function coerceJsonRecord(
    payload: unknown,
  ): Record<string, unknown> {
    if (isJsonObject(payload)) {
      return payload;
    }
    return {};
  },
  readJsonPayload = async function readJsonPayload(
    pending: Readonly<Promise<unknown>>,
  ): Promise<unknown> {
    try {
      return await pending;
    } catch {
      return undefined;
    }
  },
  parseJsonPayload = function parseJsonPayload(responseText: string): unknown {
    try {
      return JSON.parse(responseText);
    } catch {
      return undefined;
    }
  },
  fetchResponse = async function fetchResponse(
    url: string,
    fetchOptions?: FetchRequestOptions,
  ): Promise<Response> {
    // Keep a plain GET a one-argument fetch call, the shape the API tests read.
    if (fetchOptions === undefined) {
      return fetch(url);
    }
    return fetch(url, fetchOptions);
  },
  sendRequest = async function sendRequest(
    url: string,
    fetchOptions?: FetchRequestOptions,
  ): Promise<Response> {
    try {
      return await fetchResponse(url, fetchOptions);
    } catch (error) {
      if (isAbortFailure(error)) {
        throw error;
      }

      throw failureError("server");
    }
  },
  readResponseJson = async function readResponseJson(
    reply: LockedResponse,
  ): Promise<Record<string, unknown>> {
    const payload = await readJsonPayload(reply.json());
    return coerceJsonRecord(payload);
  },
  yieldForLargeNotes = async function yieldForLargeNotes(
    payload: Readonly<Record<string, unknown>>,
  ): Promise<void> {
    const { notes } = payload;
    if (Array.isArray(notes) && notes.length > LARGE_NOTES_YIELD_THRESHOLD) {
      await new Promise<void>((resolve): void => {
        setTimeout(resolve, 0);
      });
    }
  },
  parseResponseText = function parseResponseText(
    responseText: string,
  ): Record<string, unknown> {
    return coerceJsonRecord(parseJsonPayload(responseText));
  },
  responseErrorText = function responseErrorText(
    payload: Readonly<Record<string, unknown>>,
  ): string | undefined {
    const errorValue = payload.error;
    if (typeof errorValue === "string") {
      return errorValue;
    }
    return undefined;
  },
  scaledUploadPercent = function scaledUploadPercent(
    event: UploadProgressSource,
  ): number {
    return Math.min(
      PERCENT_SCALE,
      Math.max(0, Math.round((event.loaded / event.total) * PERCENT_SCALE)),
    );
  },
  progressSnapshot = function progressSnapshot(
    event: UploadProgressSource,
  ): ApiTypes.UploadProgressEvent {
    if (event.lengthComputable && event.total > 0) {
      return {
        loaded: event.loaded,
        percent: scaledUploadPercent(event),
        phase: "uploading",
        total: event.total,
      };
    }

    return {
      loaded: event.loaded,
      percent: undefined,
      phase: "uploading",
      total: undefined,
    };
  },
  watchUploadProgress = function watchUploadProgress(
    uploadXhr: UploadXhrLike,
    progressHandler: ApiTypes.UploadProgressHandler,
  ): void {
    uploadXhr.upload.addEventListener(
      "progress",
      (event: UploadProgressSource) => {
        progressHandler(progressSnapshot(event));
      },
    );
    uploadXhr.upload.addEventListener("load", () => {
      progressHandler({
        loaded: undefined,
        percent: PERCENT_SCALE,
        phase: "processing",
        total: undefined,
      });
    });
  },
  completeUpload = function completeUpload(
    uploadXhr: UploadXhrLike,
    resolve: (value: unknown) => void,
    reject: (reason: unknown) => void,
  ): void {
    const payload = parseResponseText(uploadXhr.responseText);

    if (uploadXhr.status >= OK_STATUS && uploadXhr.status < REDIRECT_STATUS) {
      resolve(normalizePayload(payload));
      return;
    }

    reject(
      failureError(
        statusReason(uploadXhr.status),
        textValue(payload.error ?? ""),
      ),
    );
  },
  startUploadRequest = async function startUploadRequest(
    url: string,
    uploadForm: Readonly<FormData>,
    progressHandler?: ApiTypes.UploadProgressHandler,
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const uploadXhr = new XMLHttpRequest();
      uploadXhr.open("POST", url);
      if (typeof progressHandler === "function") {
        watchUploadProgress(uploadXhr, progressHandler);
      }
      uploadXhr.addEventListener("load", () => {
        completeUpload(uploadXhr, resolve, reject);
      });
      uploadXhr.addEventListener("error", () => {
        reject(failureError("server"));
      });
      uploadXhr.send(uploadForm);
    });
  };

async function unwrapResponse<T>(reply: LockedResponse): Promise<T>;
async function unwrapResponse(reply: LockedResponse): Promise<unknown> {
  const payload = await readResponseJson(reply);

  if (!reply.ok) {
    throw failureError(statusReason(reply.status), responseErrorText(payload));
  }

  await yieldForLargeNotes(payload);
  return normalizePayload(payload);
}

async function submitFormUpload<T>(
  url: string,
  uploadForm: Readonly<FormData>,
  progressHandler?: ApiTypes.UploadProgressHandler,
): Promise<T>;
async function submitFormUpload(
  url: string,
  uploadForm: Readonly<FormData>,
  progressHandler?: ApiTypes.UploadProgressHandler,
): Promise<unknown> {
  return startUploadRequest(url, uploadForm, progressHandler);
}

export default Object.freeze({
  HTTP_OK: OK_STATUS,
  connectionError: failureError,
  handleResponse: unwrapResponse,
  headers,
  isAbortError: isAbortFailure,
  postFormDataWithUploadProgress: submitFormUpload,
  readJsonObject: readResponseJson,
  reasonForStatus: statusReason,
  request: sendRequest,
  wireNullable: nullablePayload,
});
