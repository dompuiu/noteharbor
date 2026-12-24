import { expect, vi } from "vitest";
import apiCoverageSupport from "./api.coverage.support";
import apiModule from "../../src/lib/api";

var { importArchive } = apiModule;

interface FakeXhrMock {
  readonly mock: {
    readonly calls: readonly (readonly unknown[])[];
  };
}

type FakeXhrView = Readonly<{
  readonly dispatchUploadLoad: () => void;
  readonly dispatchUploadProgress: (
    loaded: number,
    total: number,
    isLengthComputable: boolean,
  ) => void;
  readonly emit: (type: string) => void;
  readonly open: FakeXhrMock;
  readonly send: FakeXhrMock;
}>;

const {
    FakeXMLHttpRequest,
    HTTP_CREATED,
    UPLOAD_LOADED,
    UPLOAD_PARTIAL,
    UPLOAD_TOTAL,
  } = apiCoverageSupport,
  uploadArchiveWithProgress = function uploadArchiveWithProgress(): {
    progressEvents: unknown[];
    promise: Promise<unknown>;
  } {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const progressEvents: unknown[] = [],
      onProgress = vi.fn((event: unknown) => {
        progressEvents.push(event);
      }),
      promise = importArchive(new File(["zip"], "backup.zip"), onProgress);
    return { progressEvents, promise };
  },
  expectArchiveRequestOpen = function expectArchiveRequestOpen(
    xhr: FakeXhrView,
  ): void {
    expect(xhr.open.mock.calls[0]).toStrictEqual([
      "POST",
      "/api/archive/import?mode=replace",
    ]);
    expect(xhr.send.mock.calls.length).toBeGreaterThan(0);
  },
  expectArchiveProgress = function expectArchiveProgress(
    progressEvents: readonly unknown[],
  ): void {
    expect(progressEvents).toStrictEqual([
      { loaded: 50, percent: 50, phase: "uploading", total: 100 },
      {
        loaded: 10,
        percent: undefined,
        phase: "uploading",
        total: undefined,
      },
      {
        loaded: undefined,
        percent: 100,
        phase: "processing",
        total: undefined,
      },
    ]);
  },
  reportArchiveUploadProgress = function reportArchiveUploadProgress(
    xhr: FakeXhrView,
    progressEvents: readonly unknown[],
  ): void {
    xhr.dispatchUploadProgress(UPLOAD_LOADED, UPLOAD_TOTAL, true);
    xhr.dispatchUploadProgress(UPLOAD_PARTIAL, 0, false);
    xhr.dispatchUploadLoad();
    expectArchiveProgress(progressEvents);
  },
  completeArchiveUpload = function completeArchiveUpload(
    xhr: FakeXhrView,
    progressEvents: readonly unknown[],
  ): void {
    expectArchiveRequestOpen(xhr);
    reportArchiveUploadProgress(xhr, progressEvents);
    Reflect.set(xhr, "status", HTTP_CREATED);
    Reflect.set(xhr, "responseText", JSON.stringify({ success: true }));
    xhr.emit("load");
  },
  beginArchiveImport = function beginArchiveImport(mode: string): {
    promise: Promise<unknown>;
    xhr: FakeXhrView;
  } {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const promise = importArchive(new Blob(["zip"]), undefined, mode),
      [xhr] = FakeXMLHttpRequest.instances;
    return { promise, xhr };
  },
  expectImportRejected = async function expectImportRejected(
    promise: Readonly<Promise<unknown>>,
    xhr: FakeXhrView,
    outcome: {
      readonly reason: string;
      readonly responseText: string;
      readonly status: number;
    },
  ): Promise<void> {
    Reflect.set(xhr, "status", outcome.status);
    Reflect.set(xhr, "responseText", outcome.responseText);
    xhr.emit("load");

    await expect(promise).rejects.toMatchObject({ reason: outcome.reason });
  },
  apiCoverageArchiveSupport = {
    beginArchiveImport,
    completeArchiveUpload,
    expectArchiveRequestOpen,
    expectImportRejected,
    reportArchiveUploadProgress,
    uploadArchiveWithProgress,
  };

export default apiCoverageArchiveSupport;
