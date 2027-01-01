import autopopulateSupport from "./note-edit-form.autopopulate.support";

import { act, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getScrapeBrowserStatus: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      openScrapeBrowser: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): { default: { useCollections: () => { collections: never[] } } } => {
    const returnValue = {
      default: {
        useCollections: (): { collections: never[] } => ({ collections: [] }),
      },
    };
    return returnValue;
  },
);

const { scrapePreview } = apiModule,
  {
    NOTE_URL,
    SCRAPE_WAIT_ADVANCE_MS,
    expectChromeLaunchAndScrape,
    renderForm,
    scrapeBrowserStatus,
    setupTest,
    unavailableStatus,
  } = autopopulateSupport,
  renderAndClickScrape = async function renderAndClickScrape(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const button = await renderForm();

    await waitFor(() => {
      expect(vi.mocked(apiModule.getScrapeBrowserStatus)).toHaveBeenCalled();
    });
    await user.click(button);
  },
  createBrowserStatus = function createBrowserStatus(
    startedAt: number,
  ): () => Promise<ReturnType<typeof scrapeBrowserStatus>> {
    return async (): Promise<ReturnType<typeof scrapeBrowserStatus>> => {
      await Promise.resolve();
      return scrapeBrowserStatus(startedAt);
    };
  },
  activateFakeTimersForScrape = function activateFakeTimersForScrape(): void {
    vi.useFakeTimers();
    const startedAt = Date.now();
    vi.mocked(apiModule.getScrapeBrowserStatus).mockImplementation(
      createBrowserStatus(startedAt),
    );
    vi.mocked(apiModule.openScrapeBrowser).mockResolvedValue(unavailableStatus);
  },
  advanceScrapeWait = async function advanceScrapeWait(): Promise<void> {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SCRAPE_WAIT_ADVANCE_MS);
    });
  },
  runAvailableBrowser = async function runAvailableBrowser(): Promise<void> {
    const user = userEvent.setup();
    await renderAndClickScrape(user);

    await waitFor(() => {
      expect(scrapePreview).toHaveBeenCalledTimes(1);
    });

    expect(scrapePreview).toHaveBeenCalledWith(
      NOTE_URL,
      expect.objectContaining({ timeoutMs: 45_000 }),
    );
    expect(vi.mocked(apiModule.openScrapeBrowser)).not.toHaveBeenCalled();
  },
  runChromeLaunch = async function runChromeLaunch(): Promise<void> {
    const user = userEvent.setup();
    vi.mocked(apiModule.getScrapeBrowserStatus).mockResolvedValue(
      unavailableStatus,
    );
    await renderAndClickScrape(user);

    await waitFor(() => {
      expect(vi.mocked(apiModule.openScrapeBrowser)).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(scrapePreview).toHaveBeenCalledTimes(1);
    });
  },
  runChromeWaitPastGate =
    async function runChromeWaitPastGate(): Promise<void> {
      const button = await renderForm();
      await waitFor(() => {
        expect(vi.mocked(apiModule.getScrapeBrowserStatus)).toHaveBeenCalled();
      });

      activateFakeTimersForScrape();

      act(() => {
        fireEvent.click(button);
      });

      await advanceScrapeWait();

      expectChromeLaunchAndScrape();
    },
  runChromeLaunchFailure =
    async function runChromeLaunchFailure(): Promise<void> {
      const user = userEvent.setup();
      vi.mocked(apiModule.getScrapeBrowserStatus).mockResolvedValue(
        unavailableStatus,
      );
      vi.mocked(apiModule.openScrapeBrowser).mockResolvedValue({
        available: false,
        error: "Chrome could not be found.",
        launching: false,
        supported: true,
      });
      await renderAndClickScrape(user);

      await waitFor(() => {
        expect(vi.mocked(apiModule.openScrapeBrowser)).toHaveBeenCalledTimes(1);
      });

      expect(scrapePreview).not.toHaveBeenCalled();
    };

describe("note editor autopopulate available browser", () => {
  test("uses an already-available browser without launching Chrome", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runAvailableBrowser);
  });
});

describe("note editor autopopulate chrome launch", () => {
  test("launches Chrome when it is not available, then scrapes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runChromeLaunch);
  });
});

describe("note editor autopopulate chrome wait", () => {
  test("keeps waiting for Chrome past the old 10-second gate", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runChromeWaitPastGate);
  });
});

describe("note editor autopopulate launch failure", () => {
  test("does not scrape when Chrome fails to launch", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runChromeLaunchFailure);
  });
});
