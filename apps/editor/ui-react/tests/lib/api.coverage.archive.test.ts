import { describe, expect, test, vi } from "vitest";
import apiCoverageArchiveSupport from "./api.coverage.archive.support";
import apiCoverageSupport from "./api.coverage.support";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";

var { exportArchive, importArchive } = apiModule;

interface HeaderLookup {
  readonly get: (name: string) => string | undefined;
}

interface ArchiveResponse {
  blob: () => Promise<Blob>;
  headers: HeaderLookup;
  ok: boolean;
  status: number;
}

const {
    beginArchiveImport,
    completeArchiveUpload,
    expectImportRejected,
    uploadArchiveWithProgress,
  } = apiCoverageArchiveSupport,
  { FakeXMLHttpRequest, HTTP_INTERNAL_SERVER_ERROR, jsonResponse, setupTest } =
    apiCoverageSupport,
  runRejectsNonFile = async function runRejectsNonFile(): Promise<void> {
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

    await expect(
      Reflect.apply(importArchive, undefined, ["not-a-file"]),
    ).rejects.toThrow("Choose a .zip archive before importing.");
  },
  runUploadsProgress = async function runUploadsProgress(): Promise<void> {
    const { progressEvents, promise } = uploadArchiveWithProgress();

    expect(FakeXMLHttpRequest.instances).toHaveLength(1);

    {
      const [xhr] = FakeXMLHttpRequest.instances;
      completeArchiveUpload(xhr, progressEvents);
    }

    await expect(promise).resolves.toStrictEqual({ success: true });
  },
  expectMergeRejected = async function expectMergeRejected(): Promise<void> {
    const second = beginArchiveImport("merge");

    await expectImportRejected(second.promise, second.xhr, {
      reason: "generic",
      responseText: "not json",
      status: 500,
    });
  },
  runStatusAndTransport =
    async function runStatusAndTransport(): Promise<void> {
      const first = beginArchiveImport("");

      expect(first.xhr.open.mock.calls[0]).toStrictEqual([
        "POST",
        "/api/archive/import",
      ]);

      await expectImportRejected(first.promise, first.xhr, {
        reason: "database",
        responseText: JSON.stringify({ error: "Database unavailable." }),
        status: 503,
      });

      await expectMergeRejected();
    },
  runTransportError = async function runTransportError(): Promise<void> {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

    const promise = importArchive(new Blob(["zip"])),
      [xhr] = FakeXMLHttpRequest.instances;
    xhr.emit("error");

    await expect(promise).rejects.toMatchObject({ reason: "server" });
  },
  runFailedExport = async function runFailedExport(): Promise<void> {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => jsonResponse(HTTP_INTERNAL_SERVER_ERROR, { error: "boom" })),
    );

    await expect(exportArchive()).rejects.toMatchObject({
      message: "boom",
      reason: "generic",
    });
  },
  makeArchiveResponse = function makeArchiveResponse(
    headerValues: HeaderLookup,
  ): ArchiveResponse {
    return {
      blob: async (): Promise<Blob> => {
        await Promise.resolve();
        return new Blob(["zip"]);
      },
      headers: {
        get: (name: string): string | undefined => headerValues.get(name),
      },
      ok: true,
      status: 200,
    };
  },
  stubArchiveFetch = function stubArchiveFetch(
    headerValues: HeaderLookup,
  ): void {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (): Promise<ArchiveResponse> => {
        await Promise.resolve();
        return makeArchiveResponse(headerValues);
      }),
    );
  },
  runOmittedHeaderFallback =
    async function runOmittedHeaderFallback(): Promise<void> {
      URL.createObjectURL = vi.fn(() => "blob:mock");
      URL.revokeObjectURL = vi.fn<(url: string) => void>();
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        () => {},
      );
      vi.stubGlobal("setTimeout", vi.fn());
      const headerValues = new Map([
        ["x-noteharbor-omitted-showcases", "not-json"],
      ]);
      stubArchiveFetch(headerValues);

      await expect(exportArchive()).resolves.toStrictEqual({
        filename: "noteharbor-archive.zip",
        omittedShowcases: [],
      });
    };

describe("archive import", () => {
  test("rejects a non-file value", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRejectsNonFile);
  });

  test("uploads with progress, success, and error callbacks", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runUploadsProgress);
  });
});

describe("archive import failures", () => {
  test("handles an error status and a transport error", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runStatusAndTransport);
  });

  test("rejects when the upload transport fails", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTransportError);
  });
});

describe("export archive edge cases", () => {
  test("passes a failed response through handleResponse", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFailedExport);
  });

  test("ignores an invalid omitted header and falls back to the default filename", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOmittedHeaderFallback);
  });
});
