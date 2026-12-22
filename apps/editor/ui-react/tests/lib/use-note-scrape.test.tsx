import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import noteFormModule, { type NoteFormState } from "../../src/lib/note-form";
import deferred from "../support/deferred";
import runWithSetupModule from "../support/run-with-setup";
import useNoteScrape from "../../src/lib/use-note-scrape";

const { state, api, SCRAPE_TOAST_MS, BROWSER_READY_TIMEOUT_PAST_MS } =
  vi.hoisted(() => {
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
    get default() {
      return state.desktop;
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/desktop-bridge", () => {
  const returnValue = {
    default: {
      getDesktopBridge: () => state.bridge,
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      scrapePreview: api.scrapePreview,
      scrapeTimeoutMessage: "Autopopulate timed out.",
    },
  };
  return returnValue;
});

{
  const { emptyNoteForm } = noteFormModule,
    setup = function setup(form: Partial<NoteFormState> = {}) {
      let currentForm = { ...emptyNoteForm, ...form } as NoteFormState;
      const formReference = { current: currentForm };
      {
        const setForm = vi.fn((updater: unknown) => {
          if (typeof updater === "function") {
            currentForm = (updater as (value: NoteFormState) => NoteFormState)(
              currentForm,
            );
          } else {
            currentForm = updater as NoteFormState;
          }

          formReference.current = currentForm;
        });
        {
          const setPendingScrapedImages = vi.fn();
          {
            const { result, unmount } = renderHook(() => {
              const returnValue = useNoteScrape({
                formRef: formReference,
                setForm,
                setPendingScrapedImages,
              });
              return returnValue;
            });
            return {
              formRef: formReference,
              result,
              setForm,
              setPendingScrapedImages,
              unmount,
            };
          }
        }
      }
    },
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      state.desktop = false;
      state.bridge = undefined;
    },
    runAutoPopulate = async function runAutoPopulate() {
      const scrape = setup();
      await act(async () => {
        await scrape.result.current.handleAutoPopulate("https://example.com");
      });
      return scrape;
    },
    expectScrapeToastForBridge = async function expectScrapeToastForBridge(
      bridge: NonNullable<typeof state.bridge>,
      expectedToast: string,
      isUnmount = false,
    ) {
      state.bridge = bridge;
      const scrape = await runAutoPopulate();

      expect(scrape.result.current.scrapeToast).toBe(expectedToast);

      if (isUnmount) {
        scrape.unmount();
      }
    },
    openConflictScrape = async function openConflictScrape() {
      api.scrapePreview.mockResolvedValueOnce({
        images: [{ sourceUrl: "/f.jpg", type: "front", variant: "full" }],
        scraped_data: {
          denomination: "10 lei",
          issue_date: "1877",
          serial: "123",
        },
      });
      const { result, setPendingScrapedImages } = setup({
        denomination: "20 lei",
      });
      await act(async () => {
        await result.current.handleAutoPopulate("https://pmgnotes.com/x");
      });

      expect(result.current.scrapeConflictOverlayOpen).toBe(true);
      expect(result.current.scrapeConflicts).toHaveLength(1);
      expect(result.current.scrapeProgress).toStrictEqual({
        count: 3,
        source: "PMG",
      });
      expect(setPendingScrapedImages).toHaveBeenCalledWith({
        image_front_full: "/f.jpg",
      });

      return { result, setPendingScrapedImages };
    },
    exerciseConflictSelectionActions =
      function exerciseConflictSelectionActions(
        result: ReturnType<typeof setup>["result"],
      ) {
        act(() => {
          const returnValue = result.current.handleScrapeConflictSelection(
            "denomination",
            "replace",
          );
          return returnValue;
        });

        expect(result.current.scrapeConflictSelections.denomination).toBe(
          "replace",
        );

        act(() => result.current.handleKeepAllScrapedConflictsCurrent());

        expect(result.current.scrapeConflictSelections.denomination).toBe(
          "keep",
        );

        act(() => result.current.handleUseAllScrapedConflicts());

        expect(result.current.scrapeConflictSelections.denomination).toBe(
          "replace",
        );

        act(() => result.current.handleApplyScrapeConflictSelections());

        expect(result.current.scrapeConflictOverlayOpen).toBe(false);
        expect(result.current.scrapeSummary).toStrictEqual({
          reason: "filled",
        });
      },
    exerciseConcurrentScrapes = async function exerciseConcurrentScrapes(
      status: ReturnType<typeof deferred<{ available: boolean }>>,
    ) {
      const { result } = setup();
      let first!: Promise<void>;
      {
        let second!: Promise<void>;
        act(() => {
          first = result.current.handleAutoPopulate("https://example.com/a");
          second = result.current.handleAutoPopulate("https://example.com/b");
        });

        // One call from the mount probe, one shared by both scrapes.
        expect(state.bridge?.getScrapeBrowserStatus).toHaveBeenCalledTimes(2);

        await act(async () => {
          status.resolve({ available: true });
          await Promise.all([first, second]);
        });
      }
    };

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
        await act(async () => {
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
        act(() => result.current.handleFieldEdited("serial"));

        expect(result.current.scrapeUndo).not.toHaveProperty("serial");
        expect(result.current.scrapeUndo).toHaveProperty("issue_date");

        act(() => result.current.handleFieldEdited("issue_date"));

        expect(result.current.scrapeUndo).toHaveProperty("grading_company");

        act(() => result.current.handleFieldEdited("grading_company"));

        expect(result.current.scrapeUndo).toHaveProperty("denomination");
      });
    });

    test("clears scrape undo and summary after the last field edit", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = await openConflictScrape();

        exerciseConflictSelectionActions(result);
        act(() => result.current.handleFieldEdited("serial"));
        act(() => result.current.handleFieldEdited("issue_date"));
        act(() => result.current.handleFieldEdited("grading_company"));
        act(() => result.current.handleFieldEdited("denomination"));

        expect(result.current.scrapeUndo).toBeUndefined();
        expect(result.current.scrapeSummary).toBeUndefined();

        act(() => result.current.handleUndoScrape());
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
        act(() => result.current.handleCancelScrapeConflicts());

        expect(result.current.scrapeSummary).toStrictEqual({ reason: "kept" });
        expect(result.current.scrapeConflictOverlayOpen).toBe(false);

        act(() => result.current.handleApplyScrapeConflictSelections());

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
          getScrapeBrowserStatus: vi.fn(() => status.promise),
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
          getScrapeBrowserStatus: vi
            .fn()
            .mockResolvedValue({ available: false }),
          openScrapeBrowser: vi.fn().mockResolvedValue({ available: false }),
        };
        const { result } = setup();

        let pending!: Promise<void>;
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
          getScrapeBrowserStatus: vi
            .fn()
            .mockResolvedValue({ available: true }),
          openScrapeBrowser: vi.fn(),
        };
        api.scrapePreview.mockResolvedValue(okResult);
        const { result } = setup();

        await act(async () => {
          await result.current.handleAutoPopulate("https://example.com");
        });
        act(() => result.current.reset());
        await waitFor(() =>
          expect(result.current.scrapeSummary).toBeUndefined(),
        );
      });
    });
  });
}
