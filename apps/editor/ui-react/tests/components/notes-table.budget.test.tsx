import { describe, expect, test, vi } from "vitest";
import type { ComponentType } from "react";
import type DomainTypes from "../../src/types/domain";
import budgetQueriesSupport from "./notes-table.budget.queries.support";
import budgetSupport from "./notes-table.budget.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const {
    enterFindQueryAndResetCounters,
    findBudgetSearchInput,
    serializedBudgetNotes,
  } = budgetQueriesSupport,
  {
    MAX_DEFERRED_RENDERS,
    MAX_FIND_ROW_RENDERS,
    ROW_HEIGHT,
    chooseFilterField,
    noteRowRenderCount,
    resetNoteRowRenders,
    resetRenderCounters,
    resetScrollRenderCounters,
    scrollBy,
    scrollerFor,
    setupBudgetTable,
    setupTest,
    virtualizerStats,
  } = budgetSupport,
  expectFindRenderBudget = function expectFindRenderBudget(): void {
    // Find defers its query like the filter draft: the urgent keystroke
    // Commits without touching the rows, and the deferred match update is
    // The only extra commit. A remount would detach every row.
    expect(virtualizerStats.measureElementCalls).toBe(0);
    expect(virtualizerStats.renders).toBeLessThanOrEqual(MAX_DEFERRED_RENDERS);
    // Only visible rows whose marks changed paint again: the `SER-1`
    // Matches on screen, not the whole window.
    expect(noteRowRenderCount()).toBeLessThanOrEqual(MAX_FIND_ROW_RENDERS);
  },
  runFindBudget = async function runFindBudget(): Promise<void> {
    await setupBudgetTable(serializedBudgetNotes());
    const user = userEvent.setup();
    await user.keyboard("{Control>}f{/Control}");
    {
      const input = await findBudgetSearchInput();
      await enterFindQueryAndResetCounters(user, input);
    }

    expectFindRenderBudget();
  },
  runScrollTickBudget = async function runScrollTickBudget(): Promise<void> {
    const { container } = await setupBudgetTable();
    {
      const scroller = scrollerFor(container);
      resetScrollRenderCounters();
      await scrollBy(scroller, 2 * ROW_HEIGHT);
    }

    // Two rows scrolled out at the top, two entered at the bottom; the rows
    // That stayed in the window did not re-render.
    expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
    expect(noteRowRenderCount()).toBeGreaterThan(0);
    // One table commit per wheel tick: the custom scrollbar keeps its metrics
    // To itself.
    expect(virtualizerStats.renders).toBe(1);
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

// The budget from the performance spec, written down so a regression fails
// Here instead of being felt as a stutter: one cursor move paints at most two
// Note rows, a filter draft keystroke paints none, and a scroll tick commits
// The table body exactly once. Break any of these and this block goes red.
// The real-browser counterpart lives in scripts/performance/.
// See docs/performance.md for Playwright Chromium under CPU throttling on
// Synthetic 5k and 20k libraries.
describe("notes table budget guard cursor move", () => {
  test("a cursor move renders at most two note rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await setupBudgetTable();
      const user = userEvent.setup();
      resetRenderCounters();
      await user.keyboard("{ArrowDown}");

      // Moving the highlight from one note to the next changes the two rows
      // That carry it; every other row keeps its props and does not render.
      expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
      expect(noteRowRenderCount()).toBeGreaterThan(0);
      // Stable row refs mean no detach/attach cycle per commit.
      expect(virtualizerStats.measureElementCalls).toBe(0);
    });
  });
});

describe("notes table budget guard filter", () => {
  test("a filter keystroke renders no note row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await setupBudgetTable();
      const user = userEvent.setup();
      await chooseFilterField(user, "Denomination");
      resetNoteRowRenders();
      await user.type(
        screen.getByRole("searchbox", { name: "Filter Denomination" }),
        "NOTE-1",
      );

      // The draft lives in the filter bar, so the table body never sees the
      // Keystroke.
      expect(noteRowRenderCount()).toBe(0);
    });
  });
});

describe("notes table budget guard find", () => {
  test("a find keystroke remounts no rows and commits once per deferred update", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFindBudget);
  });
});

describe("notes table budget guard scroll", () => {
  test("a scroll tick commits the table body once", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runScrollTickBudget);
  });
});
