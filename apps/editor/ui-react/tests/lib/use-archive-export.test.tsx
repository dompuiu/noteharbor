import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useArchiveExport from "../../src/lib/use-archive-export";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      exportArchive: vi.fn(),
    },
  };
  return returnValue;
});

const { makeCollection, makeShowcase } = fixturesModule,
  { exportArchive } = apiModule,
  SHOWCASE_ID = 10,
  RELOADED_COLLECTION_ID = 3,
  collections = [
    makeCollection({ id: 1, name: "Default" }),
    makeCollection({ id: 2, name: "Extras" }),
  ],
  showcases = [
    makeShowcase({
      id: SHOWCASE_ID,
      name: "Show One",
      required_collection_ids: [1],
    }),
  ],
  options = function options(
    overrides: Readonly<Partial<Parameters<typeof useArchiveExport>[0]>> = {},
  ): Parameters<typeof useArchiveExport>[0] {
    return {
      busyMessage: "",
      collections,
      exportingArchive: false,
      isBusy: false,
      onClearResult: vi.fn((): void => {}),
      onExported: vi.fn((): void => {}),
      setError: vi.fn((): void => {}),
      setExportingArchive: vi.fn((): void => {}),
      showcases,
      ...overrides,
    };
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  };

describe("useArchiveExport selection", () => {
  test("starts with every collection and showcase selected", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() => useArchiveExport(options()));

      expect(result.current.selectedExportCollectionIds).toStrictEqual([1, 2]);
      expect(result.current.selectedExportShowcaseIds).toStrictEqual([
        SHOWCASE_ID,
      ]);
      expect(result.current.summary).toBe(
        "2 of 2 collections · 1 of 1 showcases",
      );
    });
  });

  test("keeps the ids that survive a reload of the lists", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, rerender } = renderHook(
        (properties: Parameters<typeof useArchiveExport>[0]) =>
          useArchiveExport(properties),
        { initialProps: options() },
      );

      act(() => {
        result.current.handleCollectionToggle(1, false);
      });
      // Collection 2 is deselected by the reload; 1 is gone; 3 is new.
      rerender(
        options({
          collections: [
            makeCollection({ id: RELOADED_COLLECTION_ID, name: "New" }),
          ],
        }),
      );

      expect(result.current.selectedExportCollectionIds).toStrictEqual([
        RELOADED_COLLECTION_ID,
      ]);
    });
  });

  test("selecting a showcase pulls in the collections it needs", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() => {
        const returnValue = useArchiveExport(
          options({
            showcases: [
              makeShowcase({
                id: SHOWCASE_ID,
                name: "Show One",
                required_collection_ids: [1, 2],
              }),
            ],
          }),
        );
        return returnValue;
      });

      act(() => {
        result.current.handleCollectionToggle(1, false);
        result.current.handleCollectionToggle(2, false);
      });

      expect(result.current.isExportBlocked).toBe(true);

      act(() => {
        result.current.handleShowcaseToggle(SHOWCASE_ID, false);
      });
      act(() => {
        result.current.handleShowcaseToggle(SHOWCASE_ID, true);
      });

      expect(result.current.selectedExportCollectionIds).toStrictEqual([1, 2]);
      expect(result.current.isExportBlocked).toBe(false);
    });
  });

  test("blocks the export while a selected showcase misses a collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() => useArchiveExport(options()));

      act(() => {
        result.current.handleCollectionToggle(1, false);
      });

      expect(result.current.isExportBlocked).toBe(true);
      expect(result.current.blockedExportMessage).toContain(
        'Showcase "Show One" needs "Default"',
      );
    });
  });
});

describe("useArchiveExport run", () => {
  test("hands the selected ids to the api and reports the saved file", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onExported = vi.fn((): void => {});
      vi.mocked(exportArchive).mockResolvedValue({
        filename: "archive.zip",
        omittedShowcases: [],
        path: "/tmp/archive.zip",
      });
      {
        const { result } = renderHook(() =>
          useArchiveExport(options({ onExported })),
        );

        await act(async () => {
          await result.current.runExport();
        });
      }

      expect(exportArchive).toHaveBeenCalledWith([1, 2], [SHOWCASE_ID]);
      expect(onExported).toHaveBeenCalledWith({
        exported: "archive.zip",
        omittedShowcases: [],
        path: "/tmp/archive.zip",
        selectedCount: 2,
        selectedShowcaseCount: 1,
      });
    });
  });

  test("reports nothing when the save dialog is dismissed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onExported = vi.fn((): void => {});
      vi.mocked(exportArchive).mockImplementation(
        async (): Promise<undefined> => {},
      );
      {
        const { result } = renderHook(() =>
          useArchiveExport(options({ onExported })),
        );

        await act(async () => {
          await result.current.runExport();
        });
      }

      expect(onExported).not.toHaveBeenCalled();
    });
  });

  test("refuses to run while the server is busy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn((): void => {}),
        { result } = renderHook(() => {
          const returnValue = useArchiveExport(
            options({ busyMessage: "busy now", isBusy: true, setError }),
          );
          return returnValue;
        });

      await act(async () => {
        await result.current.runExport();
      });

      expect(setError).toHaveBeenCalledWith("busy now");
      expect(exportArchive).not.toHaveBeenCalled();
    });
  });

  test("refuses to run while a showcase misses a collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn((): void => {}),
        { result } = renderHook(() => useArchiveExport(options({ setError })));

      act(() => {
        result.current.handleCollectionToggle(1, false);
      });
      await act(async () => {
        await result.current.runExport();
      });

      expect(exportArchive).not.toHaveBeenCalled();
      expect(setError).toHaveBeenCalledWith(
        expect.stringContaining('needs "Default"'),
      );
    });
  });

  test("reports a failed export", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn((): void => {});
      vi.mocked(exportArchive).mockRejectedValue(new Error("disk full"));
      {
        const { result } = renderHook(() =>
          useArchiveExport(options({ setError })),
        );

        await act(async () => {
          await result.current.runExport();
        });
      }

      expect(setError).toHaveBeenCalledWith("disk full");
    });
  });
});
