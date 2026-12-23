import type {
  ConflictDecision,
  ScrapeSummary,
} from "../../src/lib/note-scrape";
import type { Dispatch, SetStateAction } from "react";
import { type Mock, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import noteFormModule, { type NoteFormState } from "../../src/lib/note-form";
import useNoteScrape from "../../src/lib/use-note-scrape";

interface ConflictSelectionTarget {
  readonly handleApplyScrapeConflictSelections: () => void;
  readonly handleKeepAllScrapedConflictsCurrent: () => void;
  readonly handleScrapeConflictSelection: (
    fieldName: string,
    decision: ConflictDecision,
  ) => void;
  readonly handleUseAllScrapedConflicts: () => void;
  readonly scrapeConflictOverlayOpen: boolean;
  readonly scrapeConflictSelections: Readonly<Record<string, ConflictDecision>>;
  readonly scrapeSummary: ScrapeSummary | undefined;
}

interface ScrapeSetup {
  formRef: { current: NoteFormState };
  result: { current: ReturnType<typeof useNoteScrape> };
  setForm: Mock<
    (updater: NoteFormState | ((value: NoteFormState) => NoteFormState)) => void
  >;
  setPendingScrapedImages: Mock;
  unmount: () => void;
}

interface ScrapeMockState {
  readonly bridge: Readonly<Record<string, unknown>> | undefined;
  readonly desktop: boolean;
}

interface ScrapePreviewData {
  readonly images: readonly {
    readonly sourceUrl: string;
    readonly type: string;
    readonly variant: string;
  }[];
  readonly scraped_data: {
    readonly denomination: string;
    readonly issue_date: string;
    readonly serial: string;
  };
}

interface ScrapeSupportOptions {
  readonly api: {
    readonly scrapePreview: {
      readonly mockResolvedValueOnce: (
        value: Readonly<ScrapePreviewData>,
      ) => void;
    };
  };
  readonly state: ScrapeMockState;
}

const exerciseConflictSelectionActions =
    function exerciseConflictSelectionActions(
      result: Readonly<{ readonly current: ConflictSelectionTarget }>,
    ): void {
      act(() => {
        result.current.handleScrapeConflictSelection("denomination", "replace");
      });

      expect(result.current.scrapeConflictSelections.denomination).toBe(
        "replace",
      );

      act(() => {
        result.current.handleKeepAllScrapedConflictsCurrent();
      });

      expect(result.current.scrapeConflictSelections.denomination).toBe("keep");

      act(() => {
        result.current.handleUseAllScrapedConflicts();
      });

      expect(result.current.scrapeConflictSelections.denomination).toBe(
        "replace",
      );

      act(() => {
        result.current.handleApplyScrapeConflictSelections();
      });

      expect(result.current.scrapeConflictOverlayOpen).toBe(false);
      expect(result.current.scrapeSummary).toStrictEqual({
        reason: "filled",
      });
    },
  createScrapeSupport = function createScrapeSupport({
    api,
    state,
  }: Readonly<ScrapeSupportOptions>): {
    exerciseConflictSelectionActions: (
      result: Readonly<{ readonly current: ConflictSelectionTarget }>,
    ) => void;
    exerciseConcurrentScrapes: (
      status: Readonly<{
        resolve: (value: Readonly<{ readonly available: boolean }>) => void;
      }>,
    ) => Promise<void>;
    expectScrapeToastForBridge: (
      bridge: Readonly<NonNullable<ScrapeMockState["bridge"]>>,
      expectedToast: string,
      isUnmount?: boolean,
    ) => Promise<void>;
    openConflictScrape: () => Promise<
      Pick<ScrapeSetup, "result" | "setPendingScrapedImages">
    >;
    runAutoPopulate: () => Promise<ScrapeSetup>;
    setup: (form?: Readonly<Partial<NoteFormState>>) => ScrapeSetup;
    setupTest: () => void;
  } {
    const { emptyNoteForm } = noteFormModule,
      mergeNoteForm = function mergeNoteForm(
        form: Readonly<Partial<NoteFormState>>,
      ): NoteFormState {
        const merged: NoteFormState = { ...emptyNoteForm };
        for (const [field, value] of Object.entries(form)) {
          if (value !== undefined) {
            Reflect.set(merged, field, value);
          }
        }
        return merged;
      },
      setup = function setup(
        form: Readonly<Partial<NoteFormState>> = {},
      ): ScrapeSetup {
        let currentForm = mergeNoteForm(form);
        const formReference = { current: currentForm };
        {
          const setForm = vi.fn(
            (
              updater:
                | NoteFormState
                | ((value: NoteFormState) => NoteFormState),
            ) => {
              if (typeof updater === "function") {
                currentForm = updater(currentForm);
              } else {
                currentForm = updater;
              }

              formReference.current = currentForm;
            },
          );
          {
            const setPendingScrapedImages =
              vi.fn<
                Dispatch<
                  SetStateAction<Readonly<Record<string, string | undefined>>>
                >
              >();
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
        Reflect.set(state, "desktop", false);
        Reflect.set(state, "bridge", undefined);
      },
      runAutoPopulate = async function runAutoPopulate(): Promise<ScrapeSetup> {
        const scrape = setup();
        await act(async () => {
          await scrape.result.current.handleAutoPopulate("https://example.com");
        });
        return scrape;
      },
      expectScrapeToastForBridge = async function expectScrapeToastForBridge(
        bridge: Readonly<NonNullable<typeof state.bridge>>,
        expectedToast: string,
        isUnmount = false,
      ): Promise<void> {
        Reflect.set(state, "bridge", bridge);
        const scrape = await runAutoPopulate();

        expect(scrape.result.current.scrapeToast).toBe(expectedToast);

        if (isUnmount) {
          scrape.unmount();
        }
      },
      openConflictScrape = async function openConflictScrape(): Promise<
        Pick<ScrapeSetup, "result" | "setPendingScrapedImages">
      > {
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
      exerciseConcurrentScrapes = async function exerciseConcurrentScrapes(
        status: Readonly<{
          resolve: (value: Readonly<{ readonly available: boolean }>) => void;
        }>,
      ): Promise<void> {
        const { result } = setup();
        let first = Promise.resolve();
        {
          let second = Promise.resolve();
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

    return {
      exerciseConcurrentScrapes,
      exerciseConflictSelectionActions,
      expectScrapeToastForBridge,
      openConflictScrape,
      runAutoPopulate,
      setup,
      setupTest,
    };
  };

export default createScrapeSupport;
