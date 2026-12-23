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
      getTags: vi.fn(),
      moveNote: vi.fn(),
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
    bridge,
    expectChromeLaunchAndScrape,
    renderForm,
    scrapeBrowserStatus,
    setupTest,
    unavailableStatus,
  } = autopopulateSupport;

describe("note editor autopopulate browser handling", () => {
  test("uses an already-available browser without launching Chrome", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      {
        const button = await renderForm();

        await waitFor(() => {
          expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
        });
        await user.click(button);
      }

      await waitFor(() => {
        expect(scrapePreview).toHaveBeenCalledTimes(1);
      });

      expect(scrapePreview).toHaveBeenCalledWith(
        NOTE_URL,
        expect.objectContaining({ timeoutMs: 45_000 }),
      );
      expect(bridge.openScrapeBrowser).not.toHaveBeenCalled();
    });
  });

  test("launches Chrome when it is not available, then scrapes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      bridge.getScrapeBrowserStatus.mockResolvedValue(unavailableStatus);
      {
        const button = await renderForm();

        await waitFor(() => {
          expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
        });
        await user.click(button);
      }

      await waitFor(() => {
        expect(bridge.openScrapeBrowser).toHaveBeenCalledTimes(1);
      });
      await waitFor(() => {
        expect(scrapePreview).toHaveBeenCalledTimes(1);
      });
    });
  });

  test("keeps waiting for Chrome past the old 10-second gate", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const button = await renderForm();
      await waitFor(() => {
        expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
      });

      vi.useFakeTimers();
      {
        const startedAt = Date.now(),
          browserStatus = function browserStatus(): {
            available: boolean;
            error: undefined;
            launching: boolean;
            supported: boolean;
          } {
            return scrapeBrowserStatus(startedAt);
          };
        bridge.getScrapeBrowserStatus.mockImplementation(browserStatus);
        bridge.openScrapeBrowser.mockResolvedValue(unavailableStatus);

        act(() => {
          fireEvent.click(button);
        });

        await act(async () => {
          await vi.advanceTimersByTimeAsync(SCRAPE_WAIT_ADVANCE_MS);
        });

        expectChromeLaunchAndScrape();
      }
    });
  });

  test("does not scrape when Chrome fails to launch", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      bridge.getScrapeBrowserStatus.mockResolvedValue(unavailableStatus);
      bridge.openScrapeBrowser.mockResolvedValue({
        available: false,
        error: "Chrome could not be found.",
        launching: false,
        supported: true,
      });
      {
        const button = await renderForm();

        await waitFor(() => {
          expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
        });
        await user.click(button);
      }

      await waitFor(() => {
        expect(bridge.openScrapeBrowser).toHaveBeenCalledTimes(1);
      });

      expect(scrapePreview).not.toHaveBeenCalled();
    });
  });
});
