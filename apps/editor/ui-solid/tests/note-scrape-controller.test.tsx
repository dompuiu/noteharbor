/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-use-before-define, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn/no-null, vitest/max-expects, vitest/no-conditional-in-test, vitest/no-hooks, vitest/require-top-level-describe -- Scrape controller tests cover apply, undo, conflicts, plans, errors, and toast timers in browser mode. */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import noteFormModule, { type NoteFormState } from "../src/lib/note-form";
import noteScrapeModule from "../src/lib/note-scrape";
import useNoteScrape from "../src/lib/use-note-scrape";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", () => {
  const value = {
    default: {
      getScrapeBrowserStatus: vi.fn().mockResolvedValue({
        available: true,
        error: undefined,
        launching: false,
        supported: true,
      }),
      openScrapeBrowser: vi.fn().mockResolvedValue({
        available: true,
        error: undefined,
        launching: false,
        supported: true,
      }),
      scrapePreview: vi.fn(),
    },
  };
  return value;
});

const { scrapePreview } = apiModule,
  { emptyNoteForm } = noteFormModule,
  { NO_FIELDS_MESSAGE, SCRAPE_TOAST_MS } = noteScrapeModule,
  { flushStagedWrites } = solidHarness,
  timeoutMessage = /Autopopulate timed out before the page loaded/,
  createScrapeHarness = function createScrapeHarness(
    initialForm: NoteFormState = emptyNoteForm,
  ): {
    readonly form: () => NoteFormState;
    readonly pendingImages: () => Readonly<Record<string, string | undefined>>;
    readonly scrape: ReturnType<typeof useNoteScrape>;
    readonly unmount: () => void;
  } {
    const [formSignal, setFormSignal] =
        createSignal<NoteFormState>(initialForm),
      [pendingImages, setPendingImages] = createSignal<
        Readonly<Record<string, string | undefined>>
      >({}),
      formReference: LockedReferenceObject<NoteFormState> = {
        current: initialForm,
      },
      setForm = function setForm(
        update: NoteFormState | ((current: NoteFormState) => NoteFormState),
      ): void {
        if (typeof update === "function") {
          setFormSignal((current) => {
            const next = update(current);
            formReference.current = next;
            return next;
          });
          return;
        }
        formReference.current = update;
        setFormSignal(update);
      };
    const result: {
      scrape?: ReturnType<typeof useNoteScrape>;
    } = {};
    const Harness = function Harness(): JSX.Element {
        result.scrape = useNoteScrape({
          formRef: formReference,
          setForm,
          setPendingScrapedImages: setPendingImages,
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />),
      { scrape } = result;
    if (!scrape) {
      throw new Error("scrape controller did not initialize");
    }
    return { form: formSignal, pendingImages, scrape, unmount };
  };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(scrapePreview).mockResolvedValue({ images: [], scraped_data: {} });
});

describe("note scrape controller local state", () => {
  test("applies values, edits undo fields, undoes, and resets summary and details", () => {
    expect.hasAssertions();

    const { form, scrape, unmount } = createScrapeHarness();

    expect(scrape.applyScrapedValues({})).toBe(0);
    expect(scrape.applyScrapedValues({ grade: "VF", serial: "99" })).toBe(2);

    flushStagedWrites();

    expect(form().grade).toBe("VF");
    expect(form().serial).toBe("99");
    expect(scrape.scrapeUndo).toStrictEqual({ grade: "", serial: "" });
    expect(scrape.scrapedCount).toBe(2);
    expect(scrape.scrapedFieldSource("grade")).toBe("");

    scrape.reportScrapeResult();
    flushStagedWrites();

    expect(scrape.scrapeSummary).toStrictEqual({ reason: "match" });

    scrape.reportScrapeResult("filled");
    flushStagedWrites();
    scrubSummary(scrape);
    scrape.handleFieldEdited("missing");
    flushStagedWrites();

    expect(scrape.scrapedCount).toBe(2);

    scrape.handleFieldEdited("grade");
    flushStagedWrites();

    expect(scrape.scrapedCount).toBe(1);
    expect(scrape.scrapeUndo).toStrictEqual({ serial: "" });
    expect(scrape.scrapeSummary).toBeDefined();

    scrape.handleFieldEdited("serial");
    flushStagedWrites();

    expect(scrape.scrapedCount).toBe(0);
    expect(scrape.scrapeUndo).toBeUndefined();
    expect(scrape.scrapeSummary).toBeUndefined();

    scrape.handleUndoScrape();

    scrape.applyScrapedValues({ grade: "XF", serial: "1" });
    scrape.reportScrapeResult("filled");
    flushStagedWrites();
    scrape.handleUndoScrape();
    flushStagedWrites();

    expect(form().grade).toBe("VF");
    expect(form().serial).toBe("99");
    expect(scrape.scrapeUndo).toBeUndefined();
    expect(scrape.scrapeSummary).toBeUndefined();

    scrape.setScrapeDetails({ grade: "VF" });
    flushStagedWrites();

    expect(scrape.scrapeDetails).toStrictEqual({ grade: "VF" });

    scrape.setScrapeDetails((current) => {
      return {
        previous: current ?? null,
        updated: true,
      };
    });
    flushStagedWrites();

    expect(scrape.scrapeDetails).toStrictEqual({
      previous: { grade: "VF" },
      updated: true,
    });

    scrape.reportScrapeResult("kept");
    scrape.reset();
    flushStagedWrites();

    expect(scrape.scrapeDetails).toBeUndefined();
    expect(scrape.scrapeSummary).toBeUndefined();
    expect(scrape.scrapeUndo).toBeUndefined();
    expect(scrape.scraping).toBe(false);
    expect(scrape.scrapeToast).toBeUndefined();
    expect(scrape.scrapeConflicts).toStrictEqual([]);
    expect(scrape.scrapeConflictOverlayOpen).toBe(false);

    unmount();
  });

  test("manages conflict selections, bulk choices, apply, cancel, and close", () => {
    expect.hasAssertions();

    const { form, scrape, unmount } = createScrapeHarness(
        noteFormModule.emptyNoteForm,
      ),
      conflicts = [
        {
          currentValue: "Current",
          fieldName: "denomination",
          label: "Denomination",
          scrapedValue: "Scraped",
        },
        {
          currentValue: "Old",
          fieldName: "grade",
          label: "Grade",
          scrapedValue: "New",
        },
      ];
    scrape.openScrapeConflictOverlay(conflicts);
    flushStagedWrites();

    expect(scrape.scrapeConflictOverlayOpen).toBe(true);
    expect(scrape.scrapeConflicts).toStrictEqual(conflicts);
    expect(scrape.scrapeConflictSelections).toStrictEqual({
      denomination: "keep",
      grade: "keep",
    });

    scrape.handleScrapeConflictSelection("grade", "replace");
    flushStagedWrites();

    expect(scrape.scrapeConflictSelections.grade).toBe("replace");

    scrape.handleUseAllScrapedConflicts();
    flushStagedWrites();

    expect(scrape.scrapeConflictSelections).toStrictEqual({
      denomination: "replace",
      grade: "replace",
    });

    scrape.handleKeepAllScrapedConflictsCurrent();
    flushStagedWrites();

    expect(scrape.scrapeConflictSelections).toStrictEqual({
      denomination: "keep",
      grade: "keep",
    });

    scrape.handleScrapeConflictSelection("grade", "replace");
    flushStagedWrites();
    scrape.handleApplyScrapeConflictSelections();
    flushStagedWrites();

    expect(form().grade).toBe("New");
    expect(scrape.scrapeConflictOverlayOpen).toBe(false);
    expect(scrape.scrapeSummary).toStrictEqual({ reason: "filled" });
    expect(scrape.scrapedCount).toBe(1);

    scrape.openScrapeConflictOverlay(conflicts);
    flushStagedWrites();
    scrape.handleCancelScrapeConflicts();
    flushStagedWrites();

    expect(scrape.scrapeConflictOverlayOpen).toBe(false);
    expect(scrape.scrapeSummary).toStrictEqual({ reason: "kept" });
    expect(scrape.scrapeConflicts).toStrictEqual([]);
    expect(scrape.scrapeConflictSelections).toStrictEqual({});

    scrape.openScrapeConflictOverlay(conflicts);
    flushStagedWrites();
    scrape.closeScrapeConflictOverlay();
    flushStagedWrites();

    expect(scrape.scrapeConflictOverlayOpen).toBe(false);

    unmount();
  });
});

describe("note scrape auto populate", () => {
  test("auto fills fields, tracks source, sets metadata, and handles conflicts", async () => {
    expect.hasAssertions();

    const { form, pendingImages, scrape, unmount } = createScrapeHarness();
    vi.mocked(scrapePreview).mockResolvedValueOnce({
      images: [
        {
          sourceUrl: "https://example.com/front.jpg",
          type: "front",
          variant: "full",
        },
      ],
      scraped_data: {
        grade: "VF 30",
        serial: "123",
        source_url: "https://example.com/cert",
      },
    });
    await scrape.handleAutoPopulate(" https://pmgnotes.com/cert/123 ");
    flushStagedWrites();

    expect(scrapePreview).toHaveBeenCalledWith(
      "https://pmgnotes.com/cert/123",
      {
        timeoutMs: 45_000,
      },
    );
    expect(scrape.scraping).toBe(false);
    expect(form().grade).toBe("VF 30");
    expect(form().serial).toBe("123");
    expect(form().grading_company).toBe("PMG");
    expect(scrape.scrapeProgress).toStrictEqual({ count: 3, source: "PMG" });
    expect(scrape.scrapeSummary).toStrictEqual({ reason: "filled" });
    expect(scrape.scrapedCount).toBe(3);
    expect(scrape.scrapedFieldSource("grade")).toBe("PMG");
    expect(scrape.scrapeDetails).toStrictEqual({
      grade: "VF 30",
      serial: "123",
      source_url: "https://example.com/cert",
    });
    expect(pendingImages()).toStrictEqual({
      image_front_full: "https://example.com/front.jpg",
    });
    expect(scrape.scrapeToast).toBeUndefined();

    // Scrape with conflicts opens overlay and cancel marks kept.
    scrape.applyScrapedValues({ denomination: "Current" });
    flushStagedWrites();
    vi.mocked(scrapePreview).mockResolvedValueOnce({
      images: [],
      scraped_data: { denomination: "Conflict Denomination" },
    });
    await scrape.handleAutoPopulate("https://example.com/page");
    flushStagedWrites();

    expect(scrape.scrapeConflictOverlayOpen).toBe(true);
    expect(scrape.scrapeProgress.source).toBe("example.com");
    expect(scrape.scrapeConflictSelections).toStrictEqual({
      denomination: "keep",
    });

    scrape.handleCancelScrapeConflicts();
    flushStagedWrites();

    expect(scrape.scrapeSummary).toStrictEqual({ reason: "kept" });
    expect(scrape.scrapeConflictOverlayOpen).toBe(false);

    // Auto fill plus conflict and bulk replacement.
    scrape.applyScrapedValues({ grade: "VF" });
    flushStagedWrites();
    vi.mocked(scrapePreview).mockResolvedValueOnce({
      images: [],
      scraped_data: {
        denomination: "Replaced Denomination",
        grade: "AU",
      },
    });
    await scrape.handleAutoPopulate("https://example.com/second");
    flushStagedWrites();
    scrape.handleUseAllScrapedConflicts();
    flushStagedWrites();
    scrape.handleApplyScrapeConflictSelections();
    flushStagedWrites();

    expect(form().grade).toBe("AU");
    expect(scrape.scrapeSummary).toStrictEqual({ reason: "filled" });

    unmount();
  });

  test("shows no-field toasts, errors, timeout toast, clears old timers, and ignores empty results", async () => {
    expect.hasAssertions();

    const { scrape, unmount } = createScrapeHarness();
    await scrape.handleAutoPopulate("https://pmgnotes.com/empty");
    flushStagedWrites();

    expect(scrape.scrapeToast).toBe(NO_FIELDS_MESSAGE);

    vi.mocked(scrapePreview).mockResolvedValueOnce({
      images: [],
      scraped_data: {},
    });
    await scrape.handleAutoPopulate("https://example.com/empty");
    flushStagedWrites();

    expect(scrape.scrapeToast).toBe(NO_FIELDS_MESSAGE);

    vi.useFakeTimers();
    vi.mocked(scrapePreview).mockRejectedValueOnce(new Error("plain failure"));
    await scrape.handleAutoPopulate("https://example.com/fail");
    flushStagedWrites();

    expect(scrape.scrapeToast).toBe("plain failure");

    vi.mocked(scrapePreview).mockRejectedValueOnce(
      new Error("request timed out"),
    );
    await scrape.handleAutoPopulate("https://example.com/fail2");
    flushStagedWrites();

    expect(scrape.scrapeToast).toMatch(timeoutMessage);

    vi.advanceTimersByTime(SCRAPE_TOAST_MS);
    flushStagedWrites();

    expect(scrape.scrapeToast).toBeUndefined();

    vi.mocked(scrapePreview).mockResolvedValueOnce(undefined as never);
    await scrape.handleAutoPopulate("https://example.com/empty-result");
    flushStagedWrites();

    expect(scrape.scrapeToast).toBeUndefined();
    expect(scrape.scrapeSummary).toBeUndefined();

    vi.mocked(scrapePreview).mockRejectedValueOnce(new Error("timer failure"));
    await scrape.handleAutoPopulate("https://example.com/timer");
    flushStagedWrites();

    expect(scrape.scrapeToast).toBe("timer failure");

    unmount();
    vi.useRealTimers();
  });
});

const scrubSummary = function scrubSummary(
  scrape: ReturnType<typeof useNoteScrape>,
): void {
  expect(scrape.scrapeSummary).toStrictEqual({ reason: "filled" });
};
