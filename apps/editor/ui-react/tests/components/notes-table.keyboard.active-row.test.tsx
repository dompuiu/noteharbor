import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import coreSupportModule from "./notes-table.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import shortcutsSupportModule from "./notes-table.keyboard.shortcuts.support";
import slideshowSupportModule from "./notes-table.keyboard.slideshow.support";
import tableSupportModule from "./notes-table.keyboard.table.support";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.keyboard.virtualizer");
  return virtualizerModule;
});

const { closeSlideshow, closestRow, focusElementInAct, pressMouseOnRow } =
    coreSupportModule,
  {
    currentHash,
    focusRowByText,
    notePayload,
    renderTable,
    returnRowAfterVirtualScroll,
    rowWithText,
    setupTable,
    setupTableView,
    setupTest,
  } = tableSupportModule,
  { openSlideshowOnFirstRow } = slideshowSupportModule,
  { verifySidebarFocusKeepsHighlight } = shortcutsSupportModule,
  moveToSecondNoteAndClose = async function moveToSecondNoteAndClose(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.keyboard("{ArrowRight}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/2");
    });

    await closeSlideshow(user);

    await waitFor(() => {
      expect(currentHash()).not.toContain("slideshow");
    });
  },
  expectRestoredRowActive = async function expectRestoredRowActive(
    rerender: ReturnType<typeof setupTableView>["view"]["rerender"],
    index: number,
    denomination: string,
  ): Promise<void> {
    const restoredRow = await returnRowAfterVirtualScroll(
      rerender,
      index,
      denomination,
    );

    expect(restoredRow).toHaveClass("table-row-link--active");
  },
  closeButtonHighlightsReturned =
    async function closeButtonHighlightsReturned(): Promise<void> {
      const user = userEvent.setup(),
        { firstRow } = await openSlideshowOnFirstRow(user),
        closeButton = await screen.findByRole("button", {
          name: /close slideshow/i,
        });
      await user.click(closeButton);

      await waitFor(() => {
        expect(currentHash()).not.toContain("slideshow");
      });
      await waitFor(() => {
        expect(firstRow).toHaveFocus();
      });

      expect(firstRow).toHaveClass("table-row-link--active");
    },
  escapeHighlightsReturnedRow =
    async function escapeHighlightsReturnedRow(): Promise<void> {
      const user = userEvent.setup();
      {
        const { firstRow } = await openSlideshowOnFirstRow(user);

        await user.keyboard("{Escape}");

        await waitFor(() => {
          expect(currentHash()).not.toContain("slideshow");
        });
        await waitFor(() => {
          expect(firstRow).toHaveFocus();
        });

        expect(firstRow).toHaveClass("table-row-link--active");
      }
    },
  movingFocusAnotherRow =
    async function movingFocusAnotherRow(): Promise<void> {
      const user = userEvent.setup(),
        { firstRow } = await openSlideshowOnFirstRow(user);

      await closeSlideshow(user);

      await waitFor(() => {
        expect(firstRow).toHaveClass("table-row-link--active");
      });

      await focusRowByText("BBBB");

      await waitFor(() => {
        expect(firstRow).not.toHaveClass("table-row-link--active");
      });
    },
  focusEnteringSidebarActive =
    async function focusEnteringSidebarActive(): Promise<void> {
      renderTable();

      const row = closestRow(await screen.findByText("ZZTEST"));

      focusElementInAct(row);

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await verifySidebarFocusKeepsHighlight(row);
    },
  movingAnotherNoteThen =
    async function movingAnotherNoteThen(): Promise<void> {
      const user = userEvent.setup();

      await openSlideshowOnFirstRow(user);
      await moveToSecondNoteAndClose(user);

      {
        const secondRow = await rowWithText("BBBB");

        await waitFor(() => {
          expect(secondRow).toHaveFocus();
        });

        expect(secondRow).toHaveClass("table-row-link--active");
      }
    },
  scrollingReturnedRowOut =
    async function scrollingReturnedRowOut(): Promise<void> {
      const user = userEvent.setup(),
        { firstRow, rerender } = await openSlideshowOnFirstRow(user);

      await closeSlideshow(user);

      await waitFor(() => {
        expect(firstRow).toHaveClass("table-row-link--active");
      });

      {
        const restoredRow = await returnRowAfterVirtualScroll(
          rerender,
          1,
          "AAAA",
        );

        expect(restoredRow).toHaveClass("table-row-link--active");
      }
    },
  focusingFilterClearsActive =
    async function focusingFilterClearsActive(): Promise<void> {
      setupTable([notePayload(1, "AAAA"), notePayload(2, "BBBB")]);

      const firstRow = await rowWithText("AAAA"),
        filter = await screen.findByRole("searchbox", {
          name: "Filter Catalog",
        });

      focusElementInAct(firstRow);

      await waitFor(() => {
        expect(firstRow).toHaveClass("table-row-link--active");
      });

      focusElementInAct(filter);

      await waitFor(() => {
        expect(firstRow).not.toHaveClass("table-row-link--active");
      });
    },
  mousePressPaintCursor =
    async function mousePressPaintCursor(): Promise<void> {
      const user = setupTable([notePayload(1, "AAAA"), notePayload(2, "BBBB")]),
        firstRow = await rowWithText("AAAA"),
        secondRow = await rowWithText("BBBB");

      pressMouseOnRow(firstRow);

      expect(firstRow).toHaveFocus();
      expect(firstRow).not.toHaveClass("table-row-link--active");

      await user.keyboard("{ArrowDown}");

      await waitFor(() => {
        expect(secondRow).toHaveFocus();
      });

      expect(secondRow).toHaveClass("table-row-link--active");
    },
  downArrowCursorSurvives =
    async function downArrowCursorSurvives(): Promise<void> {
      const { user, view } = setupTableView([
          notePayload(1, "AAAA"),
          notePayload(2, "BBBB"),
        ]),
        firstRow = await rowWithText("AAAA"),
        secondRow = await rowWithText("BBBB");

      focusElementInAct(firstRow);
      await user.keyboard("{ArrowDown}");

      await waitFor(() => {
        expect(secondRow).toHaveFocus();
      });
      await expectRestoredRowActive(view.rerender, 2, "BBBB");
    },
  registerActiveRowHighlightA = function registerActiveRowHighlightA(): void {
    test("close button highlights the returned row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, closeButtonHighlightsReturned);
    });

    test("escape highlights the returned row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, escapeHighlightsReturnedRow);
    });

    test("moving focus to another row moves the active highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, movingFocusAnotherRow);
    });
  },
  registerActiveRowHighlightB = function registerActiveRowHighlightB(): void {
    test("focus entering the sidebar keeps the active highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, focusEnteringSidebarActive);
    });

    test("moving to another note then closing highlights that note's row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, movingAnotherNoteThen);
    });

    test("scrolling the returned row out of view keeps the active highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, scrollingReturnedRowOut);
    });
  },
  registerActiveRowHighlightC = function registerActiveRowHighlightC(): void {
    test("focusing a filter clears the active row highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, focusingFilterClearsActive);
    });

    test("mouse press does not paint the cursor; keyboard still claims it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, mousePressPaintCursor);
    });

    test("down arrow cursor survives scrolling out of view and back", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, downArrowCursorSurvives);
    });
  };

describe("active row highlight", () => {
  registerActiveRowHighlightA();
  registerActiveRowHighlightB();
  registerActiveRowHighlightC();
});
