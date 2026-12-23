import { type MockInstance, describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";

var { exportArchive } = apiModule;

const FIRST_SHOWCASE_ID = 10,
  SECOND_SHOWCASE_ID = 11,
  archiveResponse = function archiveResponse({
    omittedHeader,
  }: { readonly omittedHeader?: string } = {}): {
    blob: () => Promise<Blob>;
    headers: { get: (name: string) => string | undefined };
    ok: boolean;
    status: number;
  } {
    return {
      blob: async (): Promise<Blob> => {
        await Promise.resolve();
        return new Blob(["zip"]);
      },
      headers: {
        get(name: string): string | undefined {
          if (name === "content-disposition") {
            return 'attachment; filename="noteharbor-archive-2026-01-01.zip"';
          }
          if (name === "x-noteharbor-omitted-showcases") {
            return omittedHeader;
          }
          return undefined;
        },
      },
      ok: true,
      status: 200,
    };
  },
  testState = {
    download: undefined as MockInstance<() => void> | undefined,
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      vi.unstubAllGlobals();
    });
    URL.createObjectURL = vi.fn(() => "blob:mock");
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    // The browser download path clicks a real anchor; `jsdom` would otherwise
    // Try to navigate the document on every export.
    testState.download = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
  };

describe("exportArchive", () => {
  test("saves through the desktop shell without a browser download", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const saveArchive = vi.fn(
        (
          _collectionIds: readonly number[] | null,
          _showcaseIds?: readonly number[],
        ) => {
          const returnValue = {
            filename: "noteharbor-archive-2026-01-01.zip",
            omittedShowcases: ["Outside Show"],
            path: "/home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
          };
          return returnValue;
        },
      );
      vi.stubGlobal("noteHarborDesktop", { exportArchive: saveArchive });
      {
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);

        await expect(
          exportArchive([1, 2], [FIRST_SHOWCASE_ID]),
        ).resolves.toStrictEqual({
          filename: "noteharbor-archive-2026-01-01.zip",
          omittedShowcases: ["Outside Show"],
          path: "/home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
        });
        expect(saveArchive).toHaveBeenCalledWith([1, 2], [FIRST_SHOWCASE_ID]);
        expect(fetchMock).not.toHaveBeenCalled();
      }

      expect(testState.download).not.toHaveBeenCalled();
    });
  });

  test("normalizes a cancelled save dialog from wire null to undefined", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const wireNull: unknown = JSON.parse("null");

      vi.stubGlobal("noteHarborDesktop", {
        exportArchive: vi.fn(
          (
            _collectionIds: readonly number[] | null,
            _showcaseIds?: readonly number[],
          ) => wireNull,
        ),
      });

      await expect(exportArchive([1], [])).resolves.toBeUndefined();
      expect(testState.download).not.toHaveBeenCalled();
    });
  });

  test("sends an explicit wire null when the collection filter is omitted", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const saveArchive = vi.fn(
        (
          _collectionIds: readonly number[] | null,
          _showcaseIds?: readonly number[],
        ) => {
          const returnValue = {
            filename: "noteharbor-archive-2026-01-01.zip",
            omittedShowcases: [],
          };
          return returnValue;
        },
      );
      vi.stubGlobal("noteHarborDesktop", { exportArchive: saveArchive });

      await expect(exportArchive()).resolves.toStrictEqual({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: [],
      });
      expect(saveArchive.mock.calls[0][0]).toBeNull();
    });
  });

  test("falls back to the browser download when the bridge is absent", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn((_url: string, _options?: Readonly<Record<string, unknown>>) =>
          archiveResponse(),
        ),
      );

      await expect(exportArchive([1])).resolves.toStrictEqual({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: [],
      });
      expect(testState.download).toHaveBeenCalled();
    });
  });

  test("parses the omitted-showcases response header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const header = encodeURIComponent(
        JSON.stringify(["Outside", "Ünicode, name"]),
      );
      vi.stubGlobal(
        "fetch",
        vi.fn((_url: string, _options?: Readonly<Record<string, unknown>>) =>
          archiveResponse({ omittedHeader: header }),
        ),
      );

      await expect(exportArchive([1])).resolves.toStrictEqual({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: ["Outside", "Ünicode, name"],
      });
    });
  });

  test("sends the selected showcase ids", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn((_url: string, _options?: Readonly<Record<string, unknown>>) =>
          archiveResponse(),
        ),
      );
      const fetchMock = vi.mocked(fetch);

      await exportArchive([1, 2], [FIRST_SHOWCASE_ID, SECOND_SHOWCASE_ID]);

      {
        const url = fetchMock.mock.calls[0][0];

        expect(url).toContain("collectionIds=1%2C2");
        expect(url).toContain("showcaseIds=10%2C11");
      }
    });
  });

  test("sends an explicit empty showcase selection apart from no filter", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn((_url: string, _options?: Readonly<Record<string, unknown>>) =>
          archiveResponse(),
        ),
      );
      const fetchMock = vi.mocked(fetch);

      await exportArchive([1], []);

      {
        const url = fetchMock.mock.calls[0][0];

        expect(url).toContain("showcaseIds=");
      }
    });
  });

  test("omits the showcase filter when no selection is given", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn((_url: string, _options?: Readonly<Record<string, unknown>>) =>
          archiveResponse(),
        ),
      );
      const fetchMock = vi.mocked(fetch);

      await exportArchive([1]);

      {
        const url = fetchMock.mock.calls[0][0];

        expect(url).not.toContain("showcaseIds");
      }
    });
  });
});
