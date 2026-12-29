/* oxlint-disable eslint/arrow-body-style, eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/no-unused-vars, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/prefer-readonly-parameter-types, typescript/require-await, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-hooks, vitest/padding-around-all, vitest/prefer-mock-return-shorthand, vitest/require-top-level-describe -- Desktop scrape controller tests cover bridge availability, launching, polling, dedupe, recovery, and cancellation. */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import noteFormModule, { type NoteFormState } from "../src/lib/note-form";
import useNoteScrape from "../src/lib/use-note-scrape";
import solidHarness from "./support/solid-harness";

const bridgeState = vi.hoisted(() => {
  return {
    bridge: undefined as
      | {
          readonly getScrapeBrowserStatus: ReturnType<typeof vi.fn>;
          readonly openScrapeBrowser: ReturnType<typeof vi.fn>;
        }
      | undefined,
    getDesktopBridge: vi.fn(),
  };
});

vi.mock("../src/lib/api", () => {
  return {
    default: { scrapePreview: vi.fn() },
  };
});
vi.mock("../src/lib/app-mode", () => ({ default: true }));
vi.mock("../src/lib/desktop-bridge", () => {
  return {
    default: {
      handleNoteEditorTextContextMenu: vi.fn(),
      getDesktopBridge: bridgeState.getDesktopBridge,
    },
  };
});

interface BrowserStatus {
  readonly available: boolean;
  readonly error: string | undefined;
}
type AsyncStatus = () => Promise<BrowserStatus>;

const { scrapePreview } = apiModule,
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
      throw new Error("desktop scrape controller did not initialize");
    }
    return { form: formSignal, scrape, unmount };
  };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  bridgeState.bridge = undefined;
  bridgeState.getDesktopBridge.mockImplementation(() => {
    return bridgeState.bridge;
  });
  vi.mocked(scrapePreview).mockResolvedValue({
    images: [],
    scraped_data: { grade: "VF" },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("desktop scrape availability and launching", () => {
  test("reports a missing bridge and clears toast timers on unmount", async () => {
    expect.hasAssertions();

    const { scrape, unmount } = createHarness();
    await flushMicrotasks();
    await scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(scrapePreview).not.toHaveBeenCalled();
    expect(scrape.scrapeToast).toBe(
      "The desktop bridge is not available in this window.",
    );
    expect(scrape.scraping).toBe(false);

    unmount();
  });

  test("uses an already available browser and launches when unavailable", async () => {
    expect.hasAssertions();

    let isAvailable = true;
    const getStatus = vi.fn<AsyncStatus>(async () => {
        return {
          available: isAvailable,
          error: undefined,
        };
      }),
      open = vi.fn<AsyncStatus>(async () => ({
        available: isAvailable,
        error: undefined,
      }));
    bridgeState.bridge = {
      getScrapeBrowserStatus: getStatus,
      openScrapeBrowser: open,
    };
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
    open.mockImplementationOnce(async () => {
      isAvailable = true;
      return { available: true, error: undefined };
    });
    const second = createHarness();
    await flushMicrotasks();
    await second.scrape.handleAutoPopulate("https://example.com/launch");
    await flushMicrotasks();

    expect(open).toHaveBeenCalled();
    expect(scrapePreview).toHaveBeenCalledWith("https://example.com/launch", {
      timeoutMs: 45_000,
    });

    second.unmount();
  });

  test("reports open errors, missing readiness, and launch failure messages", async () => {
    expect.hasAssertions();

    const getStatus = vi.fn<AsyncStatus>(async () => {
        return {
          available: false,
          error: undefined,
        };
      }),
      open = vi.fn<AsyncStatus>(async () => {
        return {
          available: false,
          error: "launch error",
        };
      });
    bridgeState.bridge = {
      getScrapeBrowserStatus: getStatus,
      openScrapeBrowser: open,
    };
    const errorHarness = createHarness();
    await flushMicrotasks();
    await errorHarness.scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(errorHarness.scrape.scrapeToast).toBe("launch error");
    expect(scrapePreview).not.toHaveBeenCalled();

    errorHarness.unmount();

    open.mockRejectedValueOnce(new Error("open fail"));
    const throwHarness = createHarness();
    await flushMicrotasks();
    await throwHarness.scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(throwHarness.scrape.scrapeToast).toBe("open fail");

    open.mockRejectedValueOnce(undefined);
    await throwHarness.scrape.handleAutoPopulate("https://example.com/x");
    await flushMicrotasks();

    expect(throwHarness.scrape.scrapeToast).toBe(
      "Could not open Chrome for scraping.",
    );

    throwHarness.unmount();

    // Status errors are caught as unavailable.
    getStatus.mockRejectedValueOnce(new Error("status fail"));
    open.mockResolvedValueOnce({ available: true, error: undefined });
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

    let pollCount = 0;
    const getStatus = vi.fn<AsyncStatus>(async () => {
        pollCount += 1;
        return {
          available: pollCount >= 5,
          error: undefined,
        };
      }),
      open = vi.fn<AsyncStatus>(async () => {
        return {
          available: false,
          error: undefined,
        };
      });
    bridgeState.bridge = {
      getScrapeBrowserStatus: getStatus,
      openScrapeBrowser: open,
    };
    const pollingHarness = createHarness();
    await flushMicrotasks();
    const pendingPoll = pollingHarness.scrape.handleAutoPopulate(
      "https://example.com/poll",
    );
    await flushMicrotasks();

    expect(open).toHaveBeenCalled();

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
    getStatus.mockImplementation(async () => {
      return {
        available: false,
        error: undefined,
      };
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

    open.mockClear();
    // Concurrent calls share one readiness promise.
    let resolveOpen: ((value: BrowserStatus) => void) | undefined;
    getStatus.mockImplementation(async () => {
      return {
        available: false,
        error: undefined,
      };
    });
    open.mockImplementationOnce(async () => {
      return new Promise<BrowserStatus>((resolve) => {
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

    expect(open).toHaveBeenCalledTimes(1);

    resolveOpen?.({ available: true, error: undefined });
    await flushMicrotasks();
    await Promise.all([firstCall, secondCall]);
    await flushMicrotasks();

    expect(scrapePreview).toHaveBeenCalledTimes(2);

    sharedHarness.unmount();
  });
});

describe("desktop scrape recovery", () => {
  test("relaunches on CDP errors and handles failed relaunch and ordinary errors", async () => {
    expect.hasAssertions();

    let isAvailable = true;
    const getStatus = vi.fn<AsyncStatus>(async () => {
        return {
          available: isAvailable,
          error: undefined,
        };
      }),
      open = vi.fn<AsyncStatus>(async () => {
        isAvailable = true;
        return { available: true, error: undefined };
      });
    bridgeState.bridge = {
      getScrapeBrowserStatus: getStatus,
      openScrapeBrowser: open,
    };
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
    expect(getStatus).toHaveBeenCalled();
    expect(open).toHaveBeenCalled();
    expect(scrapePreview).toHaveBeenCalledTimes(2);
    expect(recovery.form().grade).toBe("AU");
    expect(recovery.scrape.scrapeToast).toBeUndefined();
    recovery.unmount();

    vi.mocked(scrapePreview).mockClear();
    vi.mocked(scrapePreview).mockImplementationOnce(() => {
      isAvailable = false;
      throw new Error("Unable to reach the configured CDP endpoint");
    });
    open.mockResolvedValueOnce({
      available: false,
      error: "cannot relaunch",
    });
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
