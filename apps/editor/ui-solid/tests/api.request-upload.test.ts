/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects -- Upload flows assert progress phases and failure reasons together. */
import { describe, expect, test, vi } from "vitest";
import requestModule from "../src/lib/api-request";

interface ProgressSource {
  readonly lengthComputable: boolean;
  readonly loaded: number;
  readonly total: number;
}

interface FakeXhrController {
  readonly emit: (type: string) => void;
  readonly emitUpload: (type: string, event: ProgressSource) => void;
  readonly xhr: {
    readonly addEventListener: (type: string, listener: () => void) => void;
    readonly open: (method: string, url: string) => void;
    readonly send: (body: unknown) => void;
    readonly upload: {
      readonly addEventListener: (
        type: string,
        listener: (event: ProgressSource) => void,
      ) => void;
    };
    responseText: string;
    status: number;
  };
}

const {
    handleResponse,
    isAbortError,
    postFormDataWithUploadProgress,
    readJsonObject,
    request,
  } = requestModule,
  HTTP_OK = 200,
  HTTP_INTERNAL_SERVER_ERROR = 500,
  HTTP_SERVICE_UNAVAILABLE = 503,
  PROGRESS_SCALE = 100,
  HALF_LOADED = 50,
  TOTAL_SIZE = 100,
  makeResponse = function makeResponse(body: unknown): LockedResponse {
    return {
      blob: async (): Promise<Blob> => {
        await Promise.resolve();
        return new Blob();
      },
      // eslint-disable-next-line unicorn/no-null -- Stubbed response has no headers.
      headers: { get: (): string | null => null },
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        return body;
      },
      ok: true,
      status: HTTP_OK,
    };
  },
  makeFailingResponse = function makeFailingResponse(): LockedResponse {
    return {
      blob: async (): Promise<Blob> => {
        await Promise.resolve();
        return new Blob();
      },
      // eslint-disable-next-line unicorn/no-null -- Stubbed response has no headers.
      headers: { get: (): string | null => null },
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        throw new Error("not json");
      },
      ok: false,
      status: HTTP_SERVICE_UNAVAILABLE,
    };
  },
  createFakeXhr = function createFakeXhr(): FakeXhrController {
    const listeners: Record<string, (() => void) | undefined> = {},
      uploadListeners: Record<
        string,
        ((event: ProgressSource) => void) | undefined
      > = {},
      xhr = {
        addEventListener: function addEventListener(
          type: string,
          listener: () => void,
        ): void {
          listeners[type] = listener;
        },
        open: vi.fn(),
        responseText: "",
        send: vi.fn(),
        status: 0,
        upload: {
          addEventListener: function addEventListener(
            type: string,
            listener: (event: ProgressSource) => void,
          ): void {
            uploadListeners[type] = listener;
          },
        },
      };
    return {
      emit: function emit(type: string): void {
        listeners[type]?.();
      },
      emitUpload: function emitUpload(
        type: string,
        event: ProgressSource,
      ): void {
        uploadListeners[type]?.(event);
      },
      xhr,
    };
  },
  installFakeXhr = function installFakeXhr(): {
    readonly current: () => FakeXhrController;
  } {
    const state: { value?: FakeXhrController } = {},
      FakeXmlHttpRequest = function FakeXmlHttpRequest(): object {
        const controller = createFakeXhr();
        state.value = controller;
        return controller.xhr;
      };
    vi.stubGlobal("XMLHttpRequest", FakeXmlHttpRequest);
    return {
      current: function current(): FakeXhrController {
        if (!state.value) {
          throw new Error("XHR was not created.");
        }
        return state.value;
      },
    };
  },
  runAbort = async function runAbort(): Promise<void> {
    const abort = new DOMException("Aborted", "AbortError");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await Promise.resolve();
        throw abort;
      }),
    );

    await expect(request("/api/slow")).rejects.toBe(abort);
    expect(isAbortError(abort)).toBe(true);
    expect(isAbortError(new Error("plain"))).toBe(false);
    // eslint-disable-next-line unicorn/no-useless-undefined -- Exercises the non-object abort guard.
    expect(isAbortError(undefined)).toBe(false);
  },
  runInvalidBodies = async function runInvalidBodies(): Promise<void> {
    await expect(readJsonObject(makeFailingResponse())).resolves.toStrictEqual(
      {},
    );
    // eslint-disable-next-line unicorn/no-null -- Exercises a non-object JSON body.
    await expect(readJsonObject(makeResponse(null))).resolves.toStrictEqual({});
    await expect(handleResponse(makeFailingResponse())).rejects.toMatchObject({
      reason: "database",
    });
    await expect(
      handleResponse(makeResponse({ value: "ok" })),
    ).resolves.toStrictEqual({ value: "ok" });
  },
  runUploadProgress = async function runUploadProgress(): Promise<void> {
    const fake = installFakeXhr(),
      progress: unknown[] = [],
      formData = new FormData(),
      promise = postFormDataWithUploadProgress(
        "/api/upload",
        formData,
        (event: unknown) => {
          progress.push(event);
        },
      ),
      controller = fake.current(),
      { xhr } = controller;

    expect(xhr.open).toHaveBeenCalledWith("POST", "/api/upload");
    expect(xhr.send).toHaveBeenCalledWith(formData);

    controller.emitUpload("progress", {
      lengthComputable: true,
      loaded: HALF_LOADED,
      total: TOTAL_SIZE,
    });
    controller.emitUpload("progress", {
      lengthComputable: false,
      loaded: HALF_LOADED,
      total: 0,
    });
    controller.emitUpload("load", {
      lengthComputable: false,
      loaded: TOTAL_SIZE,
      total: TOTAL_SIZE,
    });
    xhr.responseText = JSON.stringify({ ok: true });
    xhr.status = HTTP_OK;
    controller.emit("load");

    await expect(promise).resolves.toStrictEqual({ ok: true });
    expect(progress).toStrictEqual([
      {
        loaded: HALF_LOADED,
        percent: HALF_LOADED,
        phase: "uploading",
        total: TOTAL_SIZE,
      },
      {
        loaded: HALF_LOADED,
        percent: undefined,
        phase: "uploading",
        total: undefined,
      },
      {
        loaded: undefined,
        percent: PROGRESS_SCALE,
        phase: "processing",
        total: undefined,
      },
    ]);
  },
  runRejectedUpload = async function runRejectedUpload(
    properties: Readonly<{
      readonly emit: "error" | "load";
      readonly expected: Readonly<Record<string, unknown>>;
      readonly responseText: string;
      readonly status: number;
    }>,
  ): Promise<void> {
    const fake = installFakeXhr(),
      promise = postFormDataWithUploadProgress("/api/upload", new FormData()),
      { xhr } = fake.current();

    xhr.responseText = properties.responseText;
    xhr.status = properties.status;
    fake.current().emit(properties.emit);

    await expect(promise).rejects.toMatchObject(properties.expected);
  },
  runUploadFailures = async function runUploadFailures(): Promise<void> {
    await runRejectedUpload({
      emit: "load",
      expected: { message: "Upload refused.", reason: "database" },
      responseText: JSON.stringify({ error: "Upload refused." }),
      status: HTTP_SERVICE_UNAVAILABLE,
    });
    await runRejectedUpload({
      emit: "load",
      expected: { message: "Request failed.", reason: "generic" },
      responseText: "not-json",
      status: HTTP_INTERNAL_SERVER_ERROR,
    });
    await runRejectedUpload({
      emit: "error",
      expected: { reason: "server" },
      responseText: "",
      status: HTTP_OK,
    });
  },
  runUploadArrayBody = async function runUploadArrayBody(): Promise<void> {
    const fake = installFakeXhr(),
      promise = postFormDataWithUploadProgress("/api/upload", new FormData());

    fake.current().xhr.responseText = "null";
    fake.current().xhr.status = HTTP_OK;
    fake.current().emit("load");

    await expect(promise).resolves.toStrictEqual({});
  };

describe("api request boundaries", () => {
  test("an abort stays a plain abort error", async () => {
    expect.hasAssertions();

    await runAbort();
  });

  test("invalid response payloads collapse to empty objects", async () => {
    expect.hasAssertions();

    await runInvalidBodies();
  });

  test("upload progress reports upload and processing phases", async () => {
    expect.hasAssertions();

    await runUploadProgress();
  });

  test("upload failures reject with their connection reason", async () => {
    expect.hasAssertions();

    await runUploadFailures();
  });

  test("upload bodies that parse to null collapse to empty objects", async () => {
    expect.hasAssertions();

    await runUploadArrayBody();
  });
});
