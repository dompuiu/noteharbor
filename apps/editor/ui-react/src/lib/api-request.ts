import type ApiTypes from "../types/api";
import PERCENT_SCALE from "./percent";
import textValue from "./text";
import wireModule from "./api-wire";

interface RequestOptions {
  readonly body?: string | Readonly<FormData>;
  readonly cache?: RequestCache;
  readonly headers?: { readonly "Content-Type": string };
  readonly method?: string;
  readonly signal?: Readonly<AbortSignal>;
}

interface ProgressEventSource {
  readonly lengthComputable: boolean;
  readonly loaded: number;
  readonly total: number;
}

const { normalizeWireValue, wireNullable } = wireModule,
  HTTP_OK = 200,
  HTTP_MULTIPLE_CHOICES = 300,
  HTTP_SERVICE_UNAVAILABLE = 503,
  headers = {
    "Content-Type": "application/json",
  },
  // The one translation from an HTTP status to the shell's connection vocabulary.
  // A 503 is the database-aware health signal (/api/health and the DB error
  // Handler); anything else the server answered is reported generically.
  reasonForStatus = function reasonForStatus(
    status: number,
  ): ApiTypes.ConnectionReason {
    if (status === HTTP_SERVICE_UNAVAILABLE) {
      return "database";
    }
    return "generic";
  },
  // A failed request carries why it failed so the shell can show the right
  // Connection message; the message itself falls back to the generic copy.
  isAbortError = function isAbortError(error: unknown): boolean {
    return (
      error !== null &&
      error !== undefined &&
      typeof error === "object" &&
      "name" in error &&
      (error as { name?: unknown }).name === "AbortError"
    );
  },
  connectionError = function connectionError(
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
  isRecordValue = function isRecordValue(
    value: unknown,
  ): value is Record<string, unknown> {
    return value !== null && value !== undefined && typeof value === "object";
  },
  request = async function request(
    url: string,
    options?: RequestOptions,
  ): Promise<Response> {
    const fetchResponse = async function fetchResponse(): Promise<Response> {
      // Keep a plain GET a one-argument fetch call, the shape the API tests read.
      if (options === undefined) {
        return fetch(url);
      }
      return fetch(url, options);
    };

    try {
      return await fetchResponse();
    } catch (error) {
      if (isAbortError(error)) {
        throw error;
      }

      throw connectionError("server");
    }
  },
  readJsonObject = async function readJsonObject(
    response: LockedResponse,
  ): Promise<Record<string, unknown>> {
    const payload = await (async function readPayload(): Promise<unknown> {
      try {
        return await response.json();
      } catch {
        return undefined;
      }
    })();
    if (isRecordValue(payload)) {
      return payload;
    }

    return {};
  },
  parseJsonText = function parseJsonText(
    responseText: string,
  ): Record<string, unknown> {
    const payload = (function parsePayload(): unknown {
      try {
        return JSON.parse(responseText);
      } catch {
        return undefined;
      }
    })();
    if (isRecordValue(payload)) {
      return payload;
    }

    return {};
  },
  readErrorMessage = function readErrorMessage(
    payload: Readonly<Record<string, unknown>>,
  ): string | undefined {
    const errorValue = payload.error;
    if (typeof errorValue === "string") {
      return errorValue;
    }
    return undefined;
  },
  toUploadProgressEvent = function toUploadProgressEvent(
    event: ProgressEventSource,
  ): ApiTypes.UploadProgressEvent {
    if (event.lengthComputable && event.total > 0) {
      const percent = Math.min(
        PERCENT_SCALE,
        Math.max(0, Math.round((event.loaded / event.total) * PERCENT_SCALE)),
      );

      return {
        loaded: event.loaded,
        percent,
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
  ApiResponseBoundary = class ApiResponseBoundary {
    public async handle<T>(response: LockedResponse): Promise<T>;
    public async handle(response: LockedResponse): Promise<unknown> {
      const payload = await readJsonObject(response);

      if (!response.ok) {
        throw connectionError(
          reasonForStatus(response.status),
          readErrorMessage(payload),
        );
      }

      return normalizeWireValue(payload);
    }

    public async postFormData<T>(
      url: string,
      formData: Readonly<FormData>,
      onProgress?: ApiTypes.UploadProgressHandler,
    ): Promise<T>;
    public async postFormData(
      url: string,
      formData: Readonly<FormData>,
      onProgress?: ApiTypes.UploadProgressHandler,
    ): Promise<unknown> {
      return new Promise<unknown>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url);

        if (typeof onProgress === "function") {
          xhr.upload.addEventListener(
            "progress",
            (event: ProgressEventSource) => {
              onProgress(toUploadProgressEvent(event));
            },
          );
          xhr.upload.addEventListener("load", () => {
            onProgress({
              loaded: undefined,
              percent: PERCENT_SCALE,
              phase: "processing",
              total: undefined,
            });
          });
        }

        xhr.addEventListener("load", () => {
          const payload = parseJsonText(xhr.responseText);

          if (xhr.status >= HTTP_OK && xhr.status < HTTP_MULTIPLE_CHOICES) {
            resolve(normalizeWireValue(payload));
            return;
          }

          reject(
            connectionError(
              reasonForStatus(xhr.status),
              textValue(payload.error ?? ""),
            ),
          );
        });
        xhr.addEventListener("error", () => {
          reject(connectionError("server"));
        });
        xhr.send(formData);
      });
    }
  },
  responseBoundary = new ApiResponseBoundary(),
  handleResponse = async function handleResponse<T>(
    response: LockedResponse,
  ): Promise<T> {
    return responseBoundary.handle<T>(response);
  },
  postFormDataWithUploadProgress =
    async function postFormDataWithUploadProgress<T>(
      url: string,
      formData: Readonly<FormData>,
      onProgress?: ApiTypes.UploadProgressHandler,
    ): Promise<T> {
      return responseBoundary.postFormData<T>(url, formData, onProgress);
    },
  apiRequestModule = {
    HTTP_OK,
    connectionError,
    handleResponse,
    headers,
    isAbortError,
    postFormDataWithUploadProgress,
    readJsonObject,
    reasonForStatus,
    request,
    wireNullable,
  };

export default apiRequestModule;
