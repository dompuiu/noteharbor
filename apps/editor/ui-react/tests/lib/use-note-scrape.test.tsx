import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import createScrapeSupport from "./use-note-scrape.support";
import runWithSetupModule from "../support/run-with-setup";

var { state, api, SCRAPE_TOAST_MS } = vi.hoisted(() => {
  const state = {
      bridge: undefined as Record<string, unknown> | undefined,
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
  const returnValue = {
    default: {
      scrapePreview: api.scrapePreview,
      scrapeTimeoutMessage: "Autopopulate timed out.",
    },
  };
  return returnValue;
});

const {
  exerciseConflictSelectionActions,
  openConflictScrape,
  setup,
  setupTest,
} = createScrapeSupport({ api, state });

describe("useNoteScrape web flows", () => {
  test("reports no fields and manages the toast timer", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.useFakeTimers();
      api.scrapePreview.mockResolvedValue({ images: [], scraped_data: {} });
      const { result } = setup();

      await act(async () => {
        await result.current.handleAutoPopulate("https://example.com/x");
      });

      expect(result.current.scrapeToast).toMatch("No fields were found");
      expect(result.current.scraping).toBe(false);

      await act(async () => {
        await result.current.handleAutoPopulate("https://example.com/x");
      });
      act(() => {
        vi.advanceTimersByTime(SCRAPE_TOAST_MS);
      });

      expect(result.current.scrapeToast).toBeUndefined();
    });
  });

  test("warns when the scrape maps only a grading company", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      api.scrapePreview.mockResolvedValueOnce({
        images: [],
        scraped_data: {},
      });
      const { result } = setup();

      await act(async () => {
        await result.current.handleAutoPopulate("https://pmgnotes.com/x");
      });

      expect(result.current.scrapeToast).toMatch("No fields were found");
      expect(result.current.scrapeDetails).toBeUndefined();
    });
  });

  test("fills fields, opens conflicts, and applies selections", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = await openConflictScrape();

      exerciseConflictSelectionActions(result);
    });
  });

  test("drops edited fields from scrape undo", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = await openConflictScrape();

      exerciseConflictSelectionActions(result);
      act(() => {
        result.current.handleFieldEdited("serial");
      });

      expect(result.current.scrapeUndo).not.toHaveProperty("serial");
      expect(result.current.scrapeUndo).toHaveProperty("issue_date");

      act(() => {
        result.current.handleFieldEdited("issue_date");
      });

      expect(result.current.scrapeUndo).toHaveProperty("grading_company");

      act(() => {
        result.current.handleFieldEdited("grading_company");
      });

      expect(result.current.scrapeUndo).toHaveProperty("denomination");
    });
  });

  test("clears scrape undo and summary after the last field edit", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = await openConflictScrape();

      exerciseConflictSelectionActions(result);
      act(() => {
        result.current.handleFieldEdited("serial");
      });
      act(() => {
        result.current.handleFieldEdited("issue_date");
      });
      act(() => {
        result.current.handleFieldEdited("grading_company");
      });
      act(() => {
        result.current.handleFieldEdited("denomination");
      });

      expect(result.current.scrapeUndo).toBeUndefined();
      expect(result.current.scrapeSummary).toBeUndefined();

      act(() => {
        result.current.handleUndoScrape();
      });
    });
  });

  test("keeps conflicts without replacing values", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      api.scrapePreview.mockResolvedValueOnce({
        images: [],
        scraped_data: { denomination: "10 lei" },
      });
      const { result } = setup({
        denomination: "20 lei",
        grading_company: "PMG",
      });

      await act(async () => {
        await result.current.handleAutoPopulate("https://pmgnotes.com/x");
      });
      act(() => {
        result.current.handleCancelScrapeConflicts();
      });

      expect(result.current.scrapeSummary).toStrictEqual({ reason: "kept" });
      expect(result.current.scrapeConflictOverlayOpen).toBe(false);

      act(() => {
        result.current.handleApplyScrapeConflictSelections();
      });

      expect(result.current.scrapeSummary).toStrictEqual({ reason: "kept" });
    });
  });

  test("reports timed-out and generic scrape failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      api.scrapePreview
        .mockRejectedValueOnce(
          new Error("page.goto: Timeout 30000ms exceeded."),
        )
        .mockRejectedValueOnce(new Error("boom"));
      const { result } = setup();

      await act(async () => {
        await result.current.handleAutoPopulate("https://example.com");
      });

      expect(result.current.scrapeToast).toBe("Autopopulate timed out.");

      await act(async () => {
        await result.current.handleAutoPopulate("https://example.com");
      });

      expect(result.current.scrapeToast).toBe("boom");
    });
  });
});
