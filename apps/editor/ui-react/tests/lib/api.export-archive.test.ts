import { type MockInstance, describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";

var { exportArchive } = apiModule;

interface ArchiveResponse {
  blob: () => Promise<Blob>;
  headers: { readonly get: (name: string) => string | undefined };
  ok: boolean;
  status: number;
}

interface ArchiveResponseOptions {
  readonly omittedHeader?: string;
}

const FIRST_SHOWCASE_ID = 10,
  SECOND_SHOWCASE_ID = 11,
  archiveHeaderValue = function archiveHeaderValue(
    name: string,
    omittedHeader?: string,
  ): string | undefined {
    if (name === "content-disposition") {
      return 'attachment; filename="noteharbor-archive-2026-01-01.zip"';
    }
    if (name === "x-noteharbor-omitted-showcases") {
      return omittedHeader;
    }
    return undefined;
  },
  archiveResponse = function archiveResponse({
    omittedHeader,
  }: ArchiveResponseOptions = {}): ArchiveResponse {
    return {
      blob: async (): Promise<Blob> => {
        await Promise.resolve();
        return new Blob(["zip"]);
      },
      headers: {
        get(name: string): string | undefined {
          const headerValue = archiveHeaderValue(name, omittedHeader);
          return headerValue;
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
  },
  desktopArchiveResult = {
    filename: "noteharbor-archive-2026-01-01.zip",
    omittedShowcases: ["Outside Show"],
    path: "/home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
  },
  emptyArchiveResult = {
    filename: "noteharbor-archive-2026-01-01.zip",
    omittedShowcases: [],
  },
  stubDownloadFetch = function stubDownloadFetch(): void {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, _options?: Readonly<Record<string, unknown>>) =>
        archiveResponse(),
      ),
    );
  },
  runDesktopSave = async function runDesktopSave(): Promise<void> {
    const saveArchive = vi.fn(
        (
          _collectionIds: readonly number[] | null,
          _showcaseIds?: readonly number[],
        ) => desktopArchiveResult,
      ),
      fetchMock = vi.fn();
    vi.stubGlobal("noteHarborDesktop", { exportArchive: saveArchive });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      exportArchive([1, 2], [FIRST_SHOWCASE_ID]),
    ).resolves.toStrictEqual(desktopArchiveResult);
    expect(saveArchive).toHaveBeenCalledWith([1, 2], [FIRST_SHOWCASE_ID]);
    expect(fetchMock).not.toHaveBeenCalled();

    expect(testState.download).not.toHaveBeenCalled();
  },
  runCancelledDialog = async function runCancelledDialog(): Promise<void> {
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
  },
  runOmittedCollection = async function runOmittedCollection(): Promise<void> {
    const saveArchive = vi.fn(
      (
        _collectionIds: readonly number[] | null,
        _showcaseIds?: readonly number[],
      ) => emptyArchiveResult,
    );
    vi.stubGlobal("noteHarborDesktop", { exportArchive: saveArchive });

    await expect(exportArchive()).resolves.toStrictEqual(emptyArchiveResult);
    expect(saveArchive.mock.calls[0][0]).toBeNull();
  },
  runBrowserFallback = async function runBrowserFallback(): Promise<void> {
    stubDownloadFetch();

    await expect(exportArchive([1])).resolves.toStrictEqual(emptyArchiveResult);
    expect(testState.download).toHaveBeenCalled();
  },
  runOmittedHeader = async function runOmittedHeader(): Promise<void> {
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
  },
  runSelectedShowcases = async function runSelectedShowcases(): Promise<void> {
    stubDownloadFetch();
    const fetchMock = vi.mocked(fetch);

    await exportArchive([1, 2], [FIRST_SHOWCASE_ID, SECOND_SHOWCASE_ID]);

    {
      const [[url]] = fetchMock.mock.calls;

      expect(url).toContain("collectionIds=1%2C2");
      expect(url).toContain("showcaseIds=10%2C11");
    }
  },
  runEmptySelection = async function runEmptySelection(): Promise<void> {
    stubDownloadFetch();
    const fetchMock = vi.mocked(fetch);

    await exportArchive([1], []);

    {
      const [[url]] = fetchMock.mock.calls;

      expect(url).toContain("showcaseIds=");
    }
  },
  runNoSelection = async function runNoSelection(): Promise<void> {
    stubDownloadFetch();
    const fetchMock = vi.mocked(fetch);

    await exportArchive([1]);

    {
      const [[url]] = fetchMock.mock.calls;

      expect(url).not.toContain("showcaseIds");
    }
  };

describe("exportArchive", () => {
  test("saves through the desktop shell without a browser download", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDesktopSave);
  });
});

describe("exportArchive part 2", () => {
  test("normalizes a cancelled save dialog from wire null to undefined", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCancelledDialog);
  });
});

describe("exportArchive part 3", () => {
  test("sends an explicit wire null when the collection filter is omitted", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOmittedCollection);
  });
});

describe("exportArchive part 4", () => {
  test("falls back to the browser download when the bridge is absent", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runBrowserFallback);
  });
});

describe("exportArchive part 5", () => {
  test("parses the omitted-showcases response header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOmittedHeader);
  });
});

describe("exportArchive part 6", () => {
  test("sends the selected showcase ids", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSelectedShowcases);
  });
});

describe("exportArchive part 7", () => {
  test("sends an explicit empty showcase selection apart from no filter", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEmptySelection);
  });
});

describe("exportArchive part 8", () => {
  test("omits the showcase filter when no selection is given", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNoSelection);
  });
});
