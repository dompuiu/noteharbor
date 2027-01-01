/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/one-var, typescript/promise-function-async, unicorn/consistent-function-scoping -- The API mock mirrors the scrape browser status and launch round trips for the hook under test. */
import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import createScrapeSupport from "./use-note-scrape.support";
import runWithSetupModule from "../support/run-with-setup";

var { state, api, SCRAPE_TOAST_MS } = vi.hoisted(() => {
  const state = {
      bridge: undefined as
        | {
            readonly [key: string]: unknown;
            readonly getScrapeBrowserStatus?: () => Promise<unknown>;
            readonly openScrapeBrowser?: () => Promise<unknown>;
          }
        | undefined,
      desktop: false,
    },
    api = { scrapePreview: vi.fn() },
    SCRAPE_TOAST_MS = 4000,
    BROWSER_READY_TIMEOUT_PAST_MS = 31_000;
  return { BROWSER_READY_TIMEOUT_PAST_MS, SCRAPE_TOAST_MS, api, state };
});

vi.mock("../../src/lib/app-mode", () => {
  const returnValue = {
    get default(): boolean {
      return state.desktop;
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/desktop-bridge",
  (): {
    default: { getDesktopBridge: () => Record<string, unknown> | undefined };
  } => {
    const returnValue = {
      default: {
        getDesktopBridge: (): Record<string, unknown> | undefined =>
          state.bridge,
      },
    };
    return returnValue;
  },
);

vi.mock("../../src/lib/api", () => {
  const resolveStatus = async function resolveStatus(
    method: "getScrapeBrowserStatus" | "openScrapeBrowser",
  ): Promise<unknown> {
    const handler = state.bridge?.[method];
    if (!handler) {
      return { available: true, error: undefined };
    }
    const result = await handler();
    return result;
  };
  const returnValue = {
    default: {
      getScrapeBrowserStatus: (): Promise<unknown> =>
        resolveStatus("getScrapeBrowserStatus"),
      openScrapeBrowser: (): Promise<unknown> =>
        resolveStatus("openScrapeBrowser"),
      scrapePreview: api.scrapePreview,
      scrapeTimeoutMessage: "Autopopulate timed out.",
    },
  };
  return returnValue;
});

interface ScrapeView {
  readonly current: {
    readonly handleApplyScrapeConflictSelections: () => void;
    readonly handleAutoPopulate: (url: string) => Promise<void>;
    readonly handleCancelScrapeConflicts: () => void;
    readonly handleFieldEdited: (field: string) => void;
    readonly handleUndoScrape: () => void;
    readonly scrapeConflictOverlayOpen: boolean;
    readonly scrapeDetails: unknown;
    readonly scrapeSummary: unknown;
    readonly scrapeToast: string | undefined;
    readonly scrapeUndo: unknown;
    readonly scraping: boolean;
  };
}

const {
    exerciseConflictSelectionActions,
    openConflictScrape,
    setup,
    setupTest,
  } = createScrapeSupport({ api, state }),
  runAutoPopulate = async function runAutoPopulate(
    view: ScrapeView,
    url: string,
  ): Promise<void> {
    await act(async () => {
      await view.current.handleAutoPopulate(url);
    });
  },
  editField = function editField(view: ScrapeView, field: string): void {
    act(() => {
      view.current.handleFieldEdited(field);
    });
  },
  exerciseNoFieldsToast =
    async function exerciseNoFieldsToast(): Promise<void> {
      vi.useFakeTimers();
      api.scrapePreview.mockResolvedValue({ images: [], scraped_data: {} });
      const { result } = setup();

      await runAutoPopulate(result, "https://example.com/x");

      expect(result.current.scrapeToast).toMatch("No fields were found");
      expect(result.current.scraping).toBe(false);

      await runAutoPopulate(result, "https://example.com/x");
      act(() => {
        vi.advanceTimersByTime(SCRAPE_TOAST_MS);
      });

      expect(result.current.scrapeToast).toBeUndefined();
    },
  exerciseGradingOnlyWarning =
    async function exerciseGradingOnlyWarning(): Promise<void> {
      api.scrapePreview.mockResolvedValueOnce({
        images: [],
        scraped_data: {},
      });
      const { result } = setup();

      await runAutoPopulate(result, "https://pmgnotes.com/x");

      expect(result.current.scrapeToast).toMatch("No fields were found");
      expect(result.current.scrapeDetails).toBeUndefined();
    },
  exerciseConflictSelection =
    async function exerciseConflictSelection(): Promise<void> {
      const { result } = await openConflictScrape();

      exerciseConflictSelectionActions(result);
    },
  exerciseEditedUndo = async function exerciseEditedUndo(): Promise<void> {
    const { result } = await openConflictScrape();

    exerciseConflictSelectionActions(result);
    editField(result, "serial");

    expect(result.current.scrapeUndo).not.toHaveProperty("serial");
    expect(result.current.scrapeUndo).toHaveProperty("issue_date");

    editField(result, "issue_date");

    expect(result.current.scrapeUndo).toHaveProperty("grading_company");

    editField(result, "grading_company");

    expect(result.current.scrapeUndo).toHaveProperty("denomination");
  },
  exerciseClearsUndo = async function exerciseClearsUndo(): Promise<void> {
    const { result } = await openConflictScrape();

    exerciseConflictSelectionActions(result);
    editField(result, "serial");
    editField(result, "issue_date");
    editField(result, "grading_company");
    editField(result, "denomination");

    expect(result.current.scrapeUndo).toBeUndefined();
    expect(result.current.scrapeSummary).toBeUndefined();

    act(() => {
      result.current.handleUndoScrape();
    });
  },
  setupConflictingScrape = function setupConflictingScrape(): ScrapeView {
    api.scrapePreview.mockResolvedValueOnce({
      images: [],
      scraped_data: { denomination: "10 lei" },
    });
    const { result } = setup({
      denomination: "20 lei",
      grading_company: "PMG",
    });
    return result;
  },
  cancelAndExpectConflictsKept = function cancelAndExpectConflictsKept(
    view: ScrapeView,
  ): void {
    act(() => {
      view.current.handleCancelScrapeConflicts();
    });

    expect(view.current.scrapeSummary).toStrictEqual({ reason: "kept" });
    expect(view.current.scrapeConflictOverlayOpen).toBe(false);
  },
  applyAndExpectConflictsKept = function applyAndExpectConflictsKept(
    view: ScrapeView,
  ): void {
    act(() => {
      view.current.handleApplyScrapeConflictSelections();
    });

    expect(view.current.scrapeSummary).toStrictEqual({ reason: "kept" });
  },
  exerciseKeepsConflicts =
    async function exerciseKeepsConflicts(): Promise<void> {
      const result = setupConflictingScrape();

      await runAutoPopulate(result, "https://pmgnotes.com/x");
      cancelAndExpectConflictsKept(result);
      applyAndExpectConflictsKept(result);
    },
  exerciseScrapeFailures =
    async function exerciseScrapeFailures(): Promise<void> {
      api.scrapePreview
        .mockRejectedValueOnce(
          new Error("page.goto: Timeout 30000ms exceeded."),
        )
        .mockRejectedValueOnce(new Error("boom"));
      const { result } = setup();

      await runAutoPopulate(result, "https://example.com");

      expect(result.current.scrapeToast).toBe("Autopopulate timed out.");

      await runAutoPopulate(result, "https://example.com");

      expect(result.current.scrapeToast).toBe("boom");
    },
  registerNoFieldsTest = function registerNoFieldsTest(): void {
    test("reports no fields and manages the toast timer", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseNoFieldsToast);
    });
  },
  registerGradingOnlyTest = function registerGradingOnlyTest(): void {
    test("warns when the scrape maps only a grading company", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseGradingOnlyWarning);
    });
  },
  registerConflictSelectionTest =
    function registerConflictSelectionTest(): void {
      test("fills fields, opens conflicts, and applies selections", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, exerciseConflictSelection);
      });
    },
  registerEditedUndoTest = function registerEditedUndoTest(): void {
    test("drops edited fields from scrape undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseEditedUndo);
    });
  },
  registerClearsUndoTest = function registerClearsUndoTest(): void {
    test("clears scrape undo and summary after the last field edit", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseClearsUndo);
    });
  },
  registerKeepsConflictsTest = function registerKeepsConflictsTest(): void {
    test("keeps conflicts without replacing values", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseKeepsConflicts);
    });
  },
  registerScrapeFailuresTest = function registerScrapeFailuresTest(): void {
    test("reports timed-out and generic scrape failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseScrapeFailures);
    });
  };

describe("useNoteScrape web flows", () => {
  registerNoFieldsTest();
  registerGradingOnlyTest();
  registerConflictSelectionTest();
  registerEditedUndoTest();
  registerClearsUndoTest();
  registerKeepsConflictsTest();
  registerScrapeFailuresTest();
});
