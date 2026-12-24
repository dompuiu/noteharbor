import { act, renderHook } from "@testing-library/react";
import { expect, vi } from "vitest";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useArchiveExport from "../../src/lib/use-archive-export";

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
  },
  renderArchiveHook = function renderArchiveHook(
    initialOptions: Parameters<typeof useArchiveExport>[0] = options(),
  ): {
    readonly result: {
      readonly current: ReturnType<typeof useArchiveExport>;
    };
  } {
    return renderHook(() => useArchiveExport(initialOptions));
  },
  renderRerenderableArchiveHook = function renderRerenderableArchiveHook(): {
    readonly rerender: (
      properties: Parameters<typeof useArchiveExport>[0],
    ) => void;
    readonly result: {
      readonly current: ReturnType<typeof useArchiveExport>;
    };
  } {
    return renderHook(
      (properties: Parameters<typeof useArchiveExport>[0]) =>
        useArchiveExport(properties),
      { initialProps: options() },
    );
  },
  toggleCollectionOff = function toggleCollectionOff(
    result: { readonly current: ReturnType<typeof useArchiveExport> },
    collectionId: number,
  ): void {
    act(() => {
      result.current.handleCollectionToggle(collectionId, false);
    });
  },
  toggleShowcase = function toggleShowcase(
    result: { readonly current: ReturnType<typeof useArchiveExport> },
    isSelected: boolean,
  ): void {
    act(() => {
      result.current.handleShowcaseToggle(SHOWCASE_ID, isSelected);
    });
  },
  runCurrentExport = async function runCurrentExport(result: {
    readonly current: ReturnType<typeof useArchiveExport>;
  }): Promise<void> {
    await act(async () => {
      await result.current.runExport();
    });
  },
  reloadedSelectionOptions = function reloadedSelectionOptions(): Parameters<
    typeof useArchiveExport
  >[0] {
    return options({
      collections: [
        makeCollection({ id: RELOADED_COLLECTION_ID, name: "New" }),
      ],
    });
  },
  requiredShowcasesOptions = function requiredShowcasesOptions(): Parameters<
    typeof useArchiveExport
  >[0] {
    return options({
      showcases: [
        makeShowcase({
          id: SHOWCASE_ID,
          name: "Show One",
          required_collection_ids: [1, 2],
        }),
      ],
    });
  },
  mockSuccessfulExport = function mockSuccessfulExport(): void {
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "archive.zip",
      omittedShowcases: [],
      path: "/tmp/archive.zip",
    });
  },
  runInitialSelectionScenario =
    async function runInitialSelectionScenario(): Promise<void> {
      await runWithSetupModule(setupTest, () => {
        const { result } = renderArchiveHook();

        expect(result.current.selectedExportCollectionIds).toStrictEqual([
          1, 2,
        ]);
        expect(result.current.selectedExportShowcaseIds).toStrictEqual([
          SHOWCASE_ID,
        ]);
        expect(result.current.summary).toBe(
          "2 of 2 collections · 1 of 1 showcases",
        );
      });
    },
  runSurvivorIdsScenario =
    async function runSurvivorIdsScenario(): Promise<void> {
      await runWithSetupModule(setupTest, () => {
        const { result, rerender } = renderRerenderableArchiveHook();

        toggleCollectionOff(result, 1);
        rerender(reloadedSelectionOptions());

        expect(result.current.selectedExportCollectionIds).toStrictEqual([
          RELOADED_COLLECTION_ID,
        ]);
      });
    },
  runRequiredCollectionsScenario =
    async function runRequiredCollectionsScenario(): Promise<void> {
      await runWithSetupModule(setupTest, () => {
        const { result } = renderArchiveHook(requiredShowcasesOptions());

        toggleCollectionOff(result, 1);
        toggleCollectionOff(result, 2);

        expect(result.current.isExportBlocked).toBe(true);

        toggleShowcase(result, false);
        toggleShowcase(result, true);

        expect(result.current.selectedExportCollectionIds).toStrictEqual([
          1, 2,
        ]);
        expect(result.current.isExportBlocked).toBe(false);
      });
    },
  runBlockedSelectionScenario =
    async function runBlockedSelectionScenario(): Promise<void> {
      await runWithSetupModule(setupTest, () => {
        const { result } = renderArchiveHook();

        toggleCollectionOff(result, 1);

        expect(result.current.isExportBlocked).toBe(true);
        expect(result.current.blockedExportMessage).toContain(
          'Showcase "Show One" needs "Default"',
        );
      });
    },
  runExportSelectionScenario =
    async function runExportSelectionScenario(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockSuccessfulExport();
        const onExported = vi.fn((): void => {}),
          { result } = renderArchiveHook(options({ onExported }));

        await runCurrentExport(result);

        expect(exportArchive).toHaveBeenCalledWith([1, 2], [SHOWCASE_ID]);
        expect(onExported).toHaveBeenCalledWith({
          exported: "archive.zip",
          omittedShowcases: [],
          path: "/tmp/archive.zip",
          selectedCount: 2,
          selectedShowcaseCount: 1,
        });
      });
    },
  runDismissedDialogScenario =
    async function runDismissedDialogScenario(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(exportArchive).mockImplementation(
          async (): Promise<undefined> => {},
        );
        const onExported = vi.fn((): void => {}),
          { result } = renderArchiveHook(options({ onExported }));

        await runCurrentExport(result);

        expect(onExported).not.toHaveBeenCalled();
      });
    },
  runBusyServerScenario =
    async function runBusyServerScenario(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const setError = vi.fn((): void => {}),
          { result } = renderArchiveHook(
            options({ busyMessage: "busy now", isBusy: true, setError }),
          );

        await runCurrentExport(result);

        expect(setError).toHaveBeenCalledWith("busy now");
        expect(exportArchive).not.toHaveBeenCalled();
      });
    },
  runMissingCollectionScenario =
    async function runMissingCollectionScenario(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const setError = vi.fn((): void => {}),
          { result } = renderArchiveHook(options({ setError }));

        toggleCollectionOff(result, 1);
        await runCurrentExport(result);

        expect(exportArchive).not.toHaveBeenCalled();
        expect(setError).toHaveBeenCalledWith(
          expect.stringContaining('needs "Default"'),
        );
      });
    },
  runFailedExportScenario =
    async function runFailedExportScenario(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(exportArchive).mockRejectedValue(new Error("disk full"));
        const setError = vi.fn((): void => {}),
          { result } = renderArchiveHook(options({ setError }));

        await runCurrentExport(result);

        expect(setError).toHaveBeenCalledWith("disk full");
      });
    },
  selectionCases: readonly (readonly [string, () => Promise<void>])[] = [
    [
      "starts with every collection and showcase selected",
      runInitialSelectionScenario,
    ],
    [
      "keeps the ids that survive a reload of the lists",
      runSurvivorIdsScenario,
    ],
    [
      "selecting a showcase pulls in the collections it needs",
      runRequiredCollectionsScenario,
    ],
    [
      "blocks the export while a selected showcase misses a collection",
      runBlockedSelectionScenario,
    ],
  ],
  runCases: readonly (readonly [string, () => Promise<void>])[] = [
    [
      "hands the selected ids to the api and reports the saved file",
      runExportSelectionScenario,
    ],
    [
      "reports nothing when the save dialog is dismissed",
      runDismissedDialogScenario,
    ],
    ["refuses to run while the server is busy", runBusyServerScenario],
    [
      "refuses to run while a showcase misses a collection",
      runMissingCollectionScenario,
    ],
    ["reports a failed export", runFailedExportScenario],
  ],
  archiveExportScenariosModule = {
    runCases,
    selectionCases,
  };

export default archiveExportScenariosModule;
