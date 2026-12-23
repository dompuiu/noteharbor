import { act, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import createScrapeSupport from "./use-note-scrape.support";
import deferred from "../support/deferred";
import runWithSetupModule from "../support/run-with-setup";

var { state, api, BROWSER_READY_TIMEOUT_PAST_MS } = vi.hoisted(() => {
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
  exerciseConcurrentScrapes,
  expectScrapeToastForBridge,
  setup,
  setupTest,
} = createScrapeSupport({ api, state });

describe("useNoteScrape desktop flows", () => {
  const okResult = { images: [], scraped_data: { denomination: "1 leu" } };

  test("reports a missing desktop bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      state.desktop = true;
      state.bridge = undefined;
      const { result } = setup();

      await act(async () => {
        await result.current.handleAutoPopulate("https://example.com");
      });

      expect(result.current.scrapeToast).toBe(
        "The desktop bridge is not available in this window.",
      );
      expect(api.scrapePreview).not.toHaveBeenCalled();
    });
  });

  test("reports status probe, launch, and generic launch failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      state.desktop = true;
      await expectScrapeToastForBridge(
        {
          getScrapeBrowserStatus: vi
            .fn()
            .mockRejectedValueOnce(new Error("offline"))
            .mockResolvedValueOnce({ available: false }),
          openScrapeBrowser: vi
            .fn()
            .mockResolvedValueOnce({ error: "No Chrome" }),
        },
        "No Chrome",
        true,
      );
      await expectScrapeToastForBridge(
        {
          getScrapeBrowserStatus: vi
            .fn()
            .mockResolvedValue({ available: false }),
          openScrapeBrowser: vi
            .fn()
            .mockRejectedValueOnce(new Error("launch died")),
        },
        "launch died",
        true,
      );
      await expectScrapeToastForBridge(
        {
          getScrapeBrowserStatus: vi
            .fn()
            .mockResolvedValue({ available: false }),
          openScrapeBrowser: vi.fn().mockRejectedValueOnce(""),
        },
        "Could not open Chrome for scraping.",
      );
    });
  });

  test("reuses one readiness probe for concurrent scrapes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const status = deferred<{ available: boolean }>();
      state.desktop = true;
      state.bridge = {
        getScrapeBrowserStatus: vi.fn(async () => status.promise),
        openScrapeBrowser: vi.fn(),
      };
      api.scrapePreview.mockResolvedValue(okResult);
      await exerciseConcurrentScrapes(status);

      expect(api.scrapePreview).toHaveBeenCalledTimes(2);
    });
  });

  test("polls until the browser ready timeout", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.useFakeTimers();
      state.desktop = true;
      state.bridge = {
        getScrapeBrowserStatus: vi.fn().mockResolvedValue({ available: false }),
        openScrapeBrowser: vi.fn().mockResolvedValue({ available: false }),
      };
      const { result } = setup();

      let pending = Promise.resolve();
      act(() => {
        pending = result.current.handleAutoPopulate("https://example.com");
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(BROWSER_READY_TIMEOUT_PAST_MS);
        await pending;
      });

      expect(result.current.scrapeToast).toBe(
        "Chrome opened, but remote debugging on port 9222 is not ready yet.",
      );
      expect(api.scrapePreview).not.toHaveBeenCalled();
    });
  });

  test("relaunches once when scraping finds a dead CDP browser", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      state.desktop = true;
      const getScrapeBrowserStatus = vi
        .fn()
        .mockResolvedValue({ available: true });
      state.bridge = {
        getScrapeBrowserStatus,
        openScrapeBrowser: vi.fn(),
      };
      api.scrapePreview
        .mockRejectedValueOnce(
          new Error("Unable to reach the configured CDP endpoint"),
        )
        .mockResolvedValueOnce(okResult);
      {
        const { result } = setup();

        await act(async () => {
          await result.current.handleAutoPopulate("https://example.com");
        });

        expect(api.scrapePreview).toHaveBeenCalledTimes(2);
        expect(result.current.scrapeSummary).toStrictEqual({
          reason: "filled",
        });
      }
    });
  });

  test("stops when the relaunched browser is not ready", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      state.desktop = true;
      const getScrapeBrowserStatus = vi
        .fn()
        .mockResolvedValueOnce({ available: true })
        .mockResolvedValueOnce({ available: true })
        .mockResolvedValue({ available: false });
      state.bridge = {
        getScrapeBrowserStatus,
        openScrapeBrowser: vi.fn().mockResolvedValue({
          error: "No browser available",
        }),
      };
      api.scrapePreview.mockRejectedValueOnce(
        new Error("CDP browser is unavailable"),
      );
      {
        const { result } = setup();

        await act(async () => {
          await result.current.handleAutoPopulate("https://example.com");
        });

        expect(result.current.scrapeToast).toBe("No browser available");
      }

      expect(api.scrapePreview).toHaveBeenCalledTimes(1);
    });
  });

  test("reset clears pending scrape state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      state.desktop = true;
      state.bridge = {
        getScrapeBrowserStatus: vi.fn().mockResolvedValue({ available: true }),
        openScrapeBrowser: vi.fn(),
      };
      api.scrapePreview.mockResolvedValue(okResult);
      const { result } = setup();

      await act(async () => {
        await result.current.handleAutoPopulate("https://example.com");
      });
      act(() => {
        result.current.reset();
      });
      await waitFor(() => {
        expect(result.current.scrapeSummary).toBeUndefined();
      });
    });
  });
});
