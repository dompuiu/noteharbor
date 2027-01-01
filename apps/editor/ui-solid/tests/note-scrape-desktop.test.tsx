/* oxlint-disable eslint/arrow-body-style, eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/no-unused-vars, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/prefer-readonly-parameter-types, typescript/require-await, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-hooks, vitest/padding-around-all, vitest/prefer-mock-return-shorthand, vitest/require-top-level-describe -- Scrape controller tests cover browser API availability, launching, polling, dedupe, recovery, and cancellation. */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import noteFormModule, { type NoteFormState } from "../src/lib/note-form";
import type ApiTypes from "../src/types/api";
import useNoteScrape from "../src/lib/use-note-scrape";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", () => {
  return {
    default: {
      getScrapeBrowserStatus: vi.fn(),
      openScrapeBrowser: vi.fn(),
      scrapePreview: vi.fn(),
    },
  };
});

interface BrowserStatus {
  readonly available: boolean;
  readonly error: string | undefined;
}
const withFields = function withFields(
  status: BrowserStatus,
): ApiTypes.ScrapeBrowserStatus {
  return {
    available: status.available,
    error: status.error,
    launching: false,
    supported: true,
  };
};

const { getScrapeBrowserStatus, openScrapeBrowser, scrapePreview } = apiModule,
  { emptyNoteForm } = noteFormModule,
  { flushStagedWrites } = solidHarness,
  flushMicrotasks = async function flushMicrotasks(): Promise<void> {
    for (let index = 0; index < 10; index += 1) {
      await Promise.resolve();
      flushStagedWrites();
    }
  },
  createHarness = function createHarness(): {
    readonly form: () => NoteFormState;
    readonly scrape: ReturnType<typeof useNoteScrape>;
    readonly unmount: () => void;
  } {
    const [formSignal, setFormSignal] =
        createSignal<NoteFormState>(emptyNoteForm),
      formReference: LockedReferenceObject<NoteFormState> = {
        current: emptyNoteForm,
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
      },
      state: { scrape?: ReturnType<typeof useNoteScrape> } = {},
      Harness = function Harness(): JSX.Element {
        state.scrape = useNoteScrape({
          formRef: formReference,
          setForm,
          setPendingScrapedImages: vi.fn(),
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />),
      { scrape } = state;
    if (!scrape) {
      throw new Error("scrape controller did not initialize");
    }
    return { form: formSignal, scrape, unmount };
  };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.mocked(getScrapeBrowserStatus).mockResolvedValue({
    available: true,
    error: undefined,
    launching: false,
    supported: true,
  });
  vi.mocked(openScrapeBrowser).mockResolvedValue({
    available: true,
    error: undefined,
    launching: false,
    supported: true,
  });
  vi.mocked(scrapePreview).mockResolvedValue({
    images: [],
    scraped_data: { grade: "VF" },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("scrape availability and launching", () => {
  test("uses an already available browser and launches when unavailable", async () => {
    expect.hasAssertions();

    let isAvailable = true;
    vi.mocked(getScrapeBrowserStatus).mockImplementation(async () => {
      return {
        available: isAvailable,
        error: undefined,
        launching: false,
        supported: true,
      };
    });
    vi.mocked(openScrapeBrowser).mockImplementation(async () => {
      return {
        available: isAvailable,
        error: undefined,
        launching: false,
        supported: true,
      };
    });
    const first = createHarness();
    await flushMicrotasks();
    await first.scrape.handleAutoPopulate("https://example.com/ready");
    await flushMicrotasks();
    expect(scrapePreview).toHaveBeenCalledWith("https://example.com/ready", {
      timeoutMs: 45_000,
    });
    expect(first.form().grade).toBe("VF");
    first.unmount();

    isAvailable = false;
    vi.mocked(scrapePreview).mockClear();
    vi.mocked(openScrapeBrowser).mockImplementationOnce(async () => {
      isAvailable = true;
      return {
        available: true,
        error: undefined,
        launching: false,
        supported: true,
      };
    });
    const second = createHarness();
    await flushMicrotasks();
    await second.scrape.handleAutoPopulate("https://example.com/launch");
    await flushMicrotasks();

    expect(openScrapeBrowser).toHaveBeenCalled();
    expect(scrapePreview).toHaveBeenCalledWith("https://example.com/launch", {
      timeoutMs: 45_000,
    });

    second.unmount();
  });

  test("reports open errors, missing readiness, and launch failure messages", async () => {
    expect.hasAssertions();

    vi.mocked(getScrapeBrowserStatus).mockResolvedValue({
      available: false,
      error: undefined,
      launching: false,
      supported: true,
    });
    vi.mocked(openScrapeBrowser).mockResolvedValue({
      available: false,
      error: "launch error",
      launching: false,
      supported: true,
    });
    const errorHarness = createHarness();
    await flushMicrotasks();
    await errorHarness.scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(errorHarness.scrape.scrapeToast).toBe("launch error");
    expect(scrapePreview).not.toHaveBeenCalled();

    errorHarness.unmount();

    vi.mocked(openScrapeBrowser).mockRejectedValueOnce(new Error("open fail"));
    const throwHarness = createHarness();
    await flushMicrotasks();
    await throwHarness.scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(throwHarness.scrape.scrapeToast).toBe("open fail");

    vi.mocked(openScrapeBrowser).mockRejectedValueOnce(undefined);
    await throwHarness.scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(throwHarness.scrape.scrapeToast).toBe(
      "Could not open Chrome for scraping.",
    );

    throwHarness.unmount();

    // Status errors are caught as unavailable.
    vi.mocked(getScrapeBrowserStatus).mockRejectedValueOnce(
      new Error("status fail"),
    );
    vi.mocked(openScrapeBrowser).mockResolvedValueOnce({
      available: true,
      error: undefined,
      launching: false,
      supported: true,
    });
    const rejectedHarness = createHarness();
    await flushMicrotasks();
    await rejectedHarness.scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(scrapePreview).toHaveBeenCalledWith("https://example.com/x", {
      timeoutMs: 45_000,
    });

    rejectedHarness.unmount();
  });

  test("polls until the browser is ready, times out, dedupes concurrent readiness, and cancels polls", async () => {
    expect.hasAssertions();

    type AsyncStatus = () => Promise<BrowserStatus>;
    let pollCount = 0;
    const getStatus: AsyncStatus = async () => {
        pollCount += 1;
        return withFields({ available: pollCount >= 5, error: undefined });
      },
      open: AsyncStatus = async () => {
        return withFields({ available: false, error: undefined });
      };
    vi.mocked(getScrapeBrowserStatus).mockImplementation(async () => {
      return withFields(await getStatus());
    });
    vi.mocked(openScrapeBrowser).mockImplementation(async () => {
      return withFields(await open());
    });
    const pollingHarness = createHarness();
    await flushMicrotasks();
    const pendingPoll = pollingHarness.scrape.handleAutoPopulate(
      "https://example.com/poll",
    );
    await flushMicrotasks();

    expect(openScrapeBrowser).toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(500);
    await flushMicrotasks();
    await vi.advanceTimersByTimeAsync(500);
    await flushMicrotasks();
    await pendingPoll;
    await flushMicrotasks();

    expect(scrapePreview).toHaveBeenCalledWith("https://example.com/poll", {
      timeoutMs: 45_000,
    });

    pollingHarness.unmount();

    // Cancel while waiting for the poll timer.
    vi.mocked(scrapePreview).mockClear();
    pollCount = 0;
    vi.mocked(getScrapeBrowserStatus).mockImplementation(async () => {
      return withFields({ available: false, error: undefined });
    });
    const cancelHarness = createHarness();
    await flushMicrotasks();
    const pendingCancel = cancelHarness.scrape.handleAutoPopulate(
      "https://example.com/cancel",
    );
    await flushMicrotasks();
    cancelHarness.scrape.cancelPendingBrowser();
    cancelHarness.scrape.cancelPendingBrowser();
    await vi.advanceTimersByTimeAsync(500);
    await flushMicrotasks();

    expect(scrapePreview).not.toHaveBeenCalled();

    cancelHarness.unmount();

    // Timeout after thirty seconds of polling.
    const timeoutHarness = createHarness();
    await flushMicrotasks();
    const pendingTimeout = timeoutHarness.scrape.handleAutoPopulate(
      "https://example.com/timeout",
    );
    await flushMicrotasks();
    await vi.advanceTimersByTimeAsync(31_000);
    await flushMicrotasks();
    await pendingTimeout;
    await flushMicrotasks();

    expect(timeoutHarness.scrape.scrapeToast).toBe(
      "Chrome opened, but remote debugging on port 9222 is not ready yet.",
    );
    expect(scrapePreview).not.toHaveBeenCalled();

    timeoutHarness.unmount();

    vi.mocked(openScrapeBrowser).mockClear();
    // Concurrent calls share one readiness promise.
    let resolveOpen:
      | ((value: ApiTypes.ScrapeBrowserStatus) => void)
      | undefined;
    vi.mocked(getScrapeBrowserStatus).mockImplementation(async () => {
      return withFields({ available: false, error: undefined });
    });
    vi.mocked(openScrapeBrowser).mockImplementationOnce(async () => {
      return new Promise<ApiTypes.ScrapeBrowserStatus>((resolve) => {
        resolveOpen = resolve;
      });
    });
    const sharedHarness = createHarness();
    await flushMicrotasks();
    const firstCall = sharedHarness.scrape.handleAutoPopulate(
      "https://example.com/one",
    );
    await flushMicrotasks();
    const secondCall = sharedHarness.scrape.handleAutoPopulate(
      "https://example.com/two",
    );
    await flushMicrotasks();

    expect(openScrapeBrowser).toHaveBeenCalledTimes(1);

    resolveOpen?.(withFields({ available: true, error: undefined }));
    await flushMicrotasks();
    await Promise.all([firstCall, secondCall]);
    await flushMicrotasks();

    expect(scrapePreview).toHaveBeenCalledTimes(2);

    sharedHarness.unmount();
  });
});

describe("scrape recovery", () => {
  test("relaunches on CDP errors and handles failed relaunch and ordinary errors", async () => {
    expect.hasAssertions();

    let isAvailable = true;
    vi.mocked(getScrapeBrowserStatus).mockImplementation(async () => {
      return withFields({
        available: isAvailable,
        error: undefined,
      });
    });
    vi.mocked(openScrapeBrowser).mockImplementation(async () => {
      isAvailable = true;
      return withFields({ available: true, error: undefined });
    });
    vi.mocked(scrapePreview)
      .mockImplementationOnce(() => {
        isAvailable = false;
        throw new Error("Unable to reach the configured CDP endpoint");
      })
      .mockResolvedValueOnce({
        images: [],
        scraped_data: { grade: "AU" },
      });
    const recovery = createHarness();
    await flushMicrotasks();
    await recovery.scrape.handleAutoPopulate("https://example.com/recover");
    await flushMicrotasks();
    expect(getScrapeBrowserStatus).toHaveBeenCalled();
    expect(openScrapeBrowser).toHaveBeenCalled();
    expect(scrapePreview).toHaveBeenCalledTimes(2);
    expect(recovery.form().grade).toBe("AU");
    expect(recovery.scrape.scrapeToast).toBeUndefined();
    recovery.unmount();

    vi.mocked(scrapePreview).mockClear();
    vi.mocked(scrapePreview).mockImplementationOnce(() => {
      isAvailable = false;
      throw new Error("Unable to reach the configured CDP endpoint");
    });
    vi.mocked(openScrapeBrowser).mockResolvedValueOnce(
      withFields({
        available: false,
        error: "cannot relaunch",
      }),
    );
    const failedRelaunch = createHarness();
    await flushMicrotasks();
    await failedRelaunch.scrape.handleAutoPopulate(
      "https://example.com/recover-fail",
    );
    await flushMicrotasks();

    expect(scrapePreview).toHaveBeenCalledTimes(1);
    expect(failedRelaunch.scrape.scrapeToast).toBe("cannot relaunch");

    failedRelaunch.unmount();

    vi.mocked(scrapePreview).mockRejectedValueOnce(new Error("plain scrape"));
    const plainError = createHarness();
    await flushMicrotasks();
    await plainError.scrape.handleAutoPopulate("https://example.com/plain");
    await flushMicrotasks();

    expect(plainError.scrape.scrapeToast).toBe("plain scrape");
    expect(plainError.scrape.scraping).toBe(false);

    plainError.unmount();
  });
});
