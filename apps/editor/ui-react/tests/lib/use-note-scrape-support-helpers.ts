import { act, renderHook } from "@testing-library/react";
import { expect, vi } from "vitest";
import noteFormModule, { type NoteFormState } from "../../src/lib/note-form";
import type { ConflictDecision } from "../../src/lib/note-scrape";
import type UseNoteScrapeSupportTypes from "./use-note-scrape-support-types";
import useNoteScrape from "../../src/lib/use-note-scrape";

type ConcurrentStatus = UseNoteScrapeSupportTypes["ConcurrentStatus"];
type ConflictSelectionTarget =
  UseNoteScrapeSupportTypes["ConflictSelectionTarget"];
type PendingImagesMock = UseNoteScrapeSupportTypes["PendingImagesMock"];
type ScrapeSetup = UseNoteScrapeSupportTypes["ScrapeSetup"];
type ScrapeSupport = UseNoteScrapeSupportTypes["ScrapeSupport"];
type ScrapeSupportOptions = UseNoteScrapeSupportTypes["ScrapeSupportOptions"];
type ToastExpectation = UseNoteScrapeSupportTypes["ToastExpectation"];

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
  nextFormValue = function nextFormValue(
    currentForm: NoteFormState,
    updater: NoteFormState | ((value: NoteFormState) => NoteFormState),
  ): NoteFormState {
    if (typeof updater === "function") {
      return updater(currentForm);
    }
    return updater;
  },
  createMockSetForm = function createMockSetForm(
    initial: NoteFormState,
  ): Pick<ScrapeSetup, "formRef" | "setForm"> {
    const formReference = { current: initial },
      setForm = vi.fn(
        (
          updater: NoteFormState | ((value: NoteFormState) => NoteFormState),
        ): void => {
          formReference.current = nextFormValue(formReference.current, updater);
        },
      );
    return { formRef: formReference, setForm };
  },
  createPendingImagesMock =
    function createPendingImagesMock(): PendingImagesMock {
      return vi.fn<PendingImagesMock>();
    },
  setupScrapeHarness = function setupScrapeHarness(
    form: Readonly<Partial<NoteFormState>> = {},
  ): ScrapeSetup {
    const formMock = createMockSetForm(mergeNoteForm(form)),
      setPendingScrapedImages = createPendingImagesMock(),
      hookOptions = {
        formRef: formMock.formRef,
        setForm: formMock.setForm,
        setPendingScrapedImages,
      },
      rendered = renderHook(() => useNoteScrape(hookOptions));
    return {
      formRef: formMock.formRef,
      result: rendered.result,
      setForm: formMock.setForm,
      setPendingScrapedImages,
      unmount: rendered.unmount,
    };
  },
  setupScrapeTest = function setupScrapeTest(
    options: Readonly<ScrapeSupportOptions>,
  ): void {
    vi.clearAllMocks();
    Reflect.set(options.state, "desktop", false);
    Reflect.set(options.state, "bridge", undefined);
  },
  runAutoPopulateAction =
    async function runAutoPopulateAction(): Promise<ScrapeSetup> {
      const scrape = setupScrapeHarness();

      await act(async () => {
        await scrape.result.current.handleAutoPopulate("https://example.com");
      });
      return scrape;
    },
  expectScrapeToastForBridgeAction =
    async function expectScrapeToastForBridgeAction(
      options: Readonly<ScrapeSupportOptions>,
      expectation: Readonly<ToastExpectation>,
    ): Promise<void> {
      Reflect.set(options.state, "bridge", expectation.bridge);
      const scrape = await runAutoPopulateAction();

      expect(scrape.result.current.scrapeToast).toBe(expectation.expectedToast);

      if (expectation.isUnmount === true) {
        scrape.unmount();
      }
    },
  mockConflictScrapePreview = function mockConflictScrapePreview(
    options: Readonly<ScrapeSupportOptions>,
  ): void {
    options.api.scrapePreview.mockResolvedValueOnce({
      images: [{ sourceUrl: "/f.jpg", type: "front", variant: "full" }],
      scraped_data: {
        denomination: "10 lei",
        issue_date: "1877",
        serial: "123",
      },
    });
  },
  expectConflictScrapeResult = function expectConflictScrapeResult(
    result: Readonly<{ readonly current: ReturnType<typeof useNoteScrape> }>,
  ): void {
    expect(result.current.scrapeConflictOverlayOpen).toBe(true);
    expect(result.current.scrapeConflicts).toHaveLength(1);
    expect(result.current.scrapeProgress).toStrictEqual({
      count: 3,
      source: "PMG",
    });
  },
  openConflictScrapeAction = async function openConflictScrapeAction(
    options: Readonly<ScrapeSupportOptions>,
  ): Promise<Pick<ScrapeSetup, "result" | "setPendingScrapedImages">> {
    mockConflictScrapePreview(options);
    const { result, setPendingScrapedImages } = setupScrapeHarness({
      denomination: "20 lei",
    });

    await act(async () => {
      await result.current.handleAutoPopulate("https://pmgnotes.com/x");
    });
    expectConflictScrapeResult(result);

    expect(setPendingScrapedImages).toHaveBeenCalledWith({
      image_front_full: "/f.jpg",
    });

    return { result, setPendingScrapedImages };
  },
  applyConflictSelection = function applyConflictSelection(
    result: Readonly<{ readonly current: ConflictSelectionTarget }>,
    decision: ConflictDecision,
  ): void {
    act(() => {
      result.current.handleScrapeConflictSelection("denomination", decision);
    });
  },
  expectConflictDecision = function expectConflictDecision(
    result: Readonly<{ readonly current: ConflictSelectionTarget }>,
    decision: ConflictDecision,
  ): void {
    expect(result.current.scrapeConflictSelections.denomination).toBe(decision);
  },
  expectAppliedConflictSummary = function expectAppliedConflictSummary(
    result: Readonly<{ readonly current: ConflictSelectionTarget }>,
  ): void {
    expect(result.current.scrapeConflictOverlayOpen).toBe(false);
    expect(result.current.scrapeSummary).toStrictEqual({
      reason: "filled",
    });
  },
  exerciseConflictSelectionActions = function exerciseConflictSelectionActions(
    result: Readonly<{ readonly current: ConflictSelectionTarget }>,
  ): void {
    applyConflictSelection(result, "replace");
    expectConflictDecision(result, "replace");
    act(() => {
      result.current.handleKeepAllScrapedConflictsCurrent();
    });
    expectConflictDecision(result, "keep");
    act(() => {
      result.current.handleUseAllScrapedConflicts();
    });
    expectConflictDecision(result, "replace");
    act(() => {
      result.current.handleApplyScrapeConflictSelections();
    });
    expectAppliedConflictSummary(result);
  },
  startConcurrentScrapes = function startConcurrentScrapes(
    result: Readonly<{ readonly current: ReturnType<typeof useNoteScrape> }>,
  ): readonly [Promise<void>, Promise<void>] {
    let first = Promise.resolve(),
      second = Promise.resolve();
    act(() => {
      first = result.current.handleAutoPopulate("https://example.com/a");
      second = result.current.handleAutoPopulate("https://example.com/b");
    });
    return [first, second];
  },
  exerciseConcurrentScrapesAction =
    async function exerciseConcurrentScrapesAction(
      options: Readonly<ScrapeSupportOptions>,
      status: Readonly<ConcurrentStatus>,
    ): Promise<void> {
      const { result } = setupScrapeHarness(),
        [first, second] = startConcurrentScrapes(result);
      // One call from the mount probe, one shared by both scrapes.

      expect(
        options.state.bridge?.getScrapeBrowserStatus,
      ).toHaveBeenCalledTimes(2);

      await act(async () => {
        status.resolve({ available: true });
        await Promise.all([first, second]);
      });
    },
  createToastExpectation = function createToastExpectation(
    options: Readonly<ScrapeSupportOptions>,
  ): ScrapeSupport["expectScrapeToastForBridge"] {
    return async (bridge, expectedToast, isUnmount = false): Promise<void> => {
      await expectScrapeToastForBridgeAction(options, {
        bridge,
        expectedToast,
        isUnmount,
      });
    };
  },
  createScrapeSupport = function createScrapeSupport(
    options: Readonly<ScrapeSupportOptions>,
  ): ScrapeSupport {
    return {
      exerciseConcurrentScrapes: exerciseConcurrentScrapesAction.bind(
        undefined,
        options,
      ),
      exerciseConflictSelectionActions,
      expectScrapeToastForBridge: createToastExpectation(options),
      openConflictScrape: openConflictScrapeAction.bind(undefined, options),
      runAutoPopulate: runAutoPopulateAction,
      setup: setupScrapeHarness,
      setupTest: setupScrapeTest.bind(undefined, options),
    };
  };

export default createScrapeSupport;
