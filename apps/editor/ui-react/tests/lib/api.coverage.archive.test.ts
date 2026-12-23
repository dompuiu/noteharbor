import { describe, expect, test, vi } from "vitest";
import apiCoverageArchiveSupport from "./api.coverage.archive.support";
import apiCoverageSupport from "./api.coverage.support";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";

var { exportArchive, importArchive } = apiModule;

const {
    beginArchiveImport,
    completeArchiveUpload,
    expectImportRejected,
    uploadArchiveWithProgress,
  } = apiCoverageArchiveSupport,
  { FakeXMLHttpRequest, HTTP_INTERNAL_SERVER_ERROR, jsonResponse, setupTest } =
    apiCoverageSupport;

describe("archive import", () => {
  test("rejects a non-file value", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

      await expect(
        Reflect.apply(importArchive, undefined, ["not-a-file"]),
      ).rejects.toThrow("Choose a .zip archive before importing.");
    });
  });

  test("uploads with progress, success, and error callbacks", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { progressEvents, promise } = uploadArchiveWithProgress();

      expect(FakeXMLHttpRequest.instances).toHaveLength(1);

      {
        const [xhr] = FakeXMLHttpRequest.instances;
        completeArchiveUpload(xhr, progressEvents);
      }

      await expect(promise).resolves.toStrictEqual({ success: true });
    });
  });

  test("handles an error status and a transport error", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

      {
        const second = beginArchiveImport("merge");

        await expectImportRejected(second.promise, second.xhr, {
          reason: "generic",
          responseText: "not json",
          status: 500,
        });
      }
    });
  });

  test("rejects when the upload transport fails", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      FakeXMLHttpRequest.instances = [];
      vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

      const promise = importArchive(new Blob(["zip"])),
        [xhr] = FakeXMLHttpRequest.instances;
      xhr.emit("error");

      await expect(promise).rejects.toMatchObject({ reason: "server" });
    });
  });
});

describe("export archive edge cases", () => {
  test("passes a failed response through handleResponse", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() =>
          jsonResponse(HTTP_INTERNAL_SERVER_ERROR, { error: "boom" }),
        ),
      );

      await expect(exportArchive()).rejects.toMatchObject({
        message: "boom",
        reason: "generic",
      });
    });
  });

  test("ignores an invalid omitted header and falls back to the default filename", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      URL.createObjectURL = vi.fn(() => "blob:mock");
      URL.revokeObjectURL = vi.fn<(url: string) => void>();
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        () => {},
      );
      vi.stubGlobal("setTimeout", vi.fn());
      const headerValues = new Map([
        ["x-noteharbor-omitted-showcases", "not-json"],
      ]);
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async (): Promise<{
            blob: () => Promise<Blob>;
            headers: { get: (name: string) => string | undefined };
            ok: boolean;
            status: number;
          }> => {
            await Promise.resolve();
            const returnValue = {
              blob: async (): Promise<Blob> => {
                await Promise.resolve();
                return new Blob(["zip"]);
              },
              headers: {
                get: (name: string): string | undefined =>
                  headerValues.get(name),
              },
              ok: true,
              status: 200,
            };
            return returnValue;
          },
        ),
      );

      await expect(exportArchive()).resolves.toStrictEqual({
        filename: "noteharbor-archive.zip",
        omittedShowcases: [],
      });
    });
  });
});
