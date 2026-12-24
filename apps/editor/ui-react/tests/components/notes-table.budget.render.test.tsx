import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import type DomainTypes from "../../src/types/domain";
import budgetQueriesSupport from "./notes-table.budget.queries.support";
import budgetSupport from "./notes-table.budget.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    expectPanGestureClears,
    expectRenderedRowsWithinVisibleCount,
    expectScrollAddsOnlyWindowRows,
    expectWindowRowCount,
    gradingCompanyBudgetNotes,
    preparePanScenario,
    typeCompanyFilter,
  } = budgetQueriesSupport,
  {
    LARGE_TABLE_ROWS,
    ROW_HEIGHT,
    SCROLL_START_ROW,
    manyNotes,
    noteRowRenderCount,
    resetNoteRowRenders,
    scrollBy,
    scrollerFor,
    setupBudgetTable,
    setupTest,
    virtualizerStats,
  } = budgetSupport,
  runFilterCommit = async function runFilterCommit(): Promise<void> {
    const { container } = await setupBudgetTable(gradingCompanyBudgetNotes());
    {
      const user = userEvent.setup();
      await typeCompanyFilter(user);
    }

    await waitFor(() => {
      expect(
        container.querySelector(".table-footer-summary")?.textContent,
      ).toContain("Showing 30 of 60 notes");
    });

    // Every visible row rendered once; a second commit for the same row set
    // Would push the count past the number of rows on screen.
    expectRenderedRowsWithinVisibleCount(container);
  };

vi.mock("../../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("../support/windowed-virtualizer");

  return {
    default: makeWindowedVirtualizer({ overscan: 5, rowHeight: 45 }),
  };
});

vi.mock("../../src/components/note-row", async (importOriginal) => {
  const actual = await importOriginal<{
      default: ComponentType<{ note: DomainTypes.Note }>;
    }>(),
    {
      default: { trackNoteRows },
    } = await import("../support/note-row-render-counter");

  return {
    default: trackNoteRows(actual.default),
  };
});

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

describe("notes table render budget filter commit", () => {
  test("committing a filter renders each visible row once", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFilterCommit);
  });
});

describe("notes table render budget pan columns", () => {
  test("panning the columns renders no note rows and no table commit", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      {
        const { panSurface, scroller } = await preparePanScenario();

        expectPanGestureClears(scroller, panSurface);
      }

      expect(noteRowRenderCount()).toBe(0);
      expect(virtualizerStats.renders).toBe(0);
    });
  });
});

describe("notes table render budget window size", () => {
  test("fixed row height keeps the rendered window near 22 rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await setupBudgetTable(manyNotes(LARGE_TABLE_ROWS));
      {
        const scroller = scrollerFor(container);

        // Land mid-list so both overscan bands are painted.
        await scrollBy(scroller, SCROLL_START_ROW * ROW_HEIGHT);
      }

      // 14 rows fit the viewport; the overscan is four above and four below.
      expectWindowRowCount(container);
    });
  });
});

describe("notes table render budget scroll tick", () => {
  test("a scroll tick creates only the rows that enter the window", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await setupBudgetTable(manyNotes(LARGE_TABLE_ROWS));
      await expectScrollAddsOnlyWindowRows(container);
    });
  });
});

describe("notes table render budget checkbox", () => {
  test("ticking a checkbox renders one row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await setupBudgetTable();
      const user = userEvent.setup();
      resetNoteRowRenders();
      await user.click(screen.getByRole("checkbox", { name: "Select NOTE-2" }));

      expect(noteRowRenderCount()).toBeLessThanOrEqual(1);
    });
  });
});

describe("notes table render budget actions menu", () => {
  test("opening a row's actions menu renders one row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await setupBudgetTable();
      const user = userEvent.setup();
      resetNoteRowRenders();
      await user.click(
        screen.getByRole("button", { name: "Actions for NOTE-1" }),
      );

      await expect(
        screen.findByRole("menu", { name: /NOTE-1/ }),
      ).resolves.toBeInTheDocument();
      expect(noteRowRenderCount()).toBeLessThanOrEqual(1);
    });
  });
});
