import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import assertionsModule from "./notes-table.filters.assertions";
import runWithSetupModule from "../support/run-with-setup";
import setupModule from "./notes-table.filters.setup";
import supportModule from "./notes-table.filters.support";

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
    await import("./notes-table.filters.virtualizer");
  return virtualizerModule;
});

const {
    commitAddChip,
    commitChip,
    filterChips,
    rectMockRef,
    renderTable,
    setupFiltersTable,
    setupTest,
  } = setupModule,
  {
    expectBothChipsWithoutCount,
    expectChipsShareFieldLine,
    expectRailControls,
    expectWrappedRowShowsMoreFilters,
    mockRailWidths,
    rail,
    shell,
  } = assertionsModule,
  {
    MEDIUM_ACTIONS_WIDTH,
    MEDIUM_RAIL_WIDTH,
    NARROW_ACTIONS_WIDTH,
    NARROW_RAIL_WIDTH,
    WIDE_ACTIONS_WIDTH,
    WIDE_RAIL_WIDTH,
    expectDenominationFilterInMorePanel,
    expectHiddenDenominationFilter,
  } = supportModule,
  runRailAboveRowsTest = async function runRailAboveRowsTest(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");

    const children = [...shell().children],
      viewportIndex = children.findIndex((child: LockedElement) =>
        child.classList.contains("table-viewport"),
      );

    expect(children[0]).toHaveClass("table-focus-anchor");
    expect(children.indexOf(rail())).toBeGreaterThan(0);
    expect(children.indexOf(rail())).toBeLessThan(viewportIndex);

    expectRailControls();

    // The old band above the card is gone, not merely emptied.
    expect(document.querySelector(".toolbar-row--table-controls")).toBeNull();
  },
  runCommittedFilterAddsChipsTest =
    async function runCommittedFilterAddsChipsTest(): Promise<void> {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      expect(
        within(rail()).getByRole("button", {
          name: "Edit Company filter PMG",
        }),
      ).toBeInTheDocument();
      expect(rail()).toContainElement(
        document.querySelector(".table-filter-chips"),
      );
    },
  stubNarrowRect = function stubNarrowRect(): void {
    // A narrow card forces the plan to hide the last condition.
    rectMockRef.current.mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 320,
      toJSON: () => ({}),
      top: 0,
      width: 320,
      x: 0,
      y: 0,
    });
  },
  runCountChipTest = async function runCountChipTest(): Promise<void> {
    stubNarrowRect();
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "PMG");
    await commitAddChip(user, "Serial", "SER-1");
    await commitChip(user, "Denomination", "100");

    {
      const more = await screen.findByRole("button", {
        name: /^\+\d+ more filters?$/,
      });

      expect(more.textContent).toMatch(/^\+\d+$/);

      // The hidden chip is not on the line; it lives in the count's panel.
      expectHiddenDenominationFilter();
      await expectDenominationFilterInMorePanel(user, more);
    }
  },
  runChipsShareLineTest =
    async function runChipsShareLineTest(): Promise<void> {
      // 1200 − 20 of padding − 400 of field − 200 of controls − two 12px gaps
      // Leaves 556px: one short unit fits with its Clear all.
      mockRailWidths(WIDE_RAIL_WIDTH, WIDE_ACTIONS_WIDTH);
      const user = await setupFiltersTable();
      await commitChip(user, "Catalog", "Fr. 2300");

      expect(rail()).not.toHaveClass("table-rail--chips-own-line");

      // Same line as the field, before the trailing cluster in the DOM.
      expectChipsShareFieldLine();
    },
  runLoneChipTest = async function runLoneChipTest(): Promise<void> {
    // 900 − 20 − 400 of field − 380 of controls − the gaps leaves 76px. A
    // Single condition never needs a count, so it has nothing to gain from
    // Moving down: it stays and truncates.
    mockRailWidths(MEDIUM_RAIL_WIDTH, MEDIUM_ACTIONS_WIDTH);
    const user = await setupFiltersTable();
    await commitChip(user, "Catalog", "Fr. 2300");

    expect(rail()).not.toHaveClass("table-rail--chips-own-line");
  },
  runSecondChipOwnLineTest =
    async function runSecondChipOwnLineTest(): Promise<void> {
      // The 76px gap is enough for one chip, not two: the inline line would need
      // A `+1`, and a count belongs to a row with room to name what it hides.
      // The chips move down; the long row holds both, so no count is needed
      // There either.
      mockRailWidths(MEDIUM_RAIL_WIDTH, MEDIUM_ACTIONS_WIDTH);
      const user = await setupFiltersTable();
      await commitChip(user, "Catalog", "Fr. 2300");
      await commitAddChip(user, "Serial", "SER-1");

      expect(rail()).toHaveClass("table-rail--chips-own-line");

      // The full row holds both, so there is no count to show: `+N` is only a
      // Row problem, never the reason for moving down.
      expectBothChipsWithoutCount();
    },
  runNoRoomTest = async function runNoRoomTest(): Promise<void> {
    // 640 − 20 − 400 of field − 260 of controls − the gaps leaves nothing, so
    // The chips take the full 620px row whatever they hold.
    mockRailWidths(NARROW_RAIL_WIDTH, NARROW_ACTIONS_WIDTH);
    const user = await setupFiltersTable();
    await commitChip(user, "Catalog", "Fr. 2300");

    {
      const chips = filterChips();

      expect(rail()).toHaveClass("table-rail--chips-own-line");
      expect(
        within(chips).getByRole("button", { name: "Clear all" }),
      ).toBeInTheDocument();
    }
  },
  runOwnRowCountTest = async function runOwnRowCountTest(): Promise<void> {
    // Same zero-room rail, 620px of row. Five short filters need more than it
    // Has, so the row keeps what fits and names the rest in `+N`.
    mockRailWidths(NARROW_RAIL_WIDTH, NARROW_ACTIONS_WIDTH);
    const user = await setupFiltersTable();
    await commitChip(user, "Catalog", "Fr. 2300");
    await commitAddChip(user, "Serial", "SER-1");
    await commitChip(user, "Company", "PMG");
    await commitChip(user, "Denomination", "100");
    await commitChip(user, "Grade", "66");

    expect(rail()).toHaveClass("table-rail--chips-own-line");

    // The line keeps whole units only; the hidden ones live in the count.
    expectWrappedRowShowsMoreFilters();
  },
  registerRailTestsOne = function registerRailTestsOne(): void {
    test("the filter bar is the card's rail, above the rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRailAboveRowsTest);
    });

    test("a committed filter adds its chips to the rail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCommittedFilterAddsChipsTest);
    });

    test("the count chip carries the conditions the line cannot show", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCountChipTest);
    });
  },
  registerRailTestsTwo = function registerRailTestsTwo(): void {
    test("the chips share the field's line while they fit beside it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runChipsShareLineTest);
    });

    test("a lone chip stays on the line even when it truncates", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runLoneChipTest);
    });

    test("a second chip that would need a +N sends the whole row down", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSecondChipOwnLineTest);
    });
  },
  registerRailTestsThree = function registerRailTestsThree(): void {
    test("the row drops when the field's line has no room at all", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNoRoomTest);
    });

    test("the count appears on the own row only when that row is full too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runOwnRowCountTest);
    });
  };

describe("notes table filter rail", () => {
  registerRailTestsOne();
  registerRailTestsTwo();
  registerRailTestsThree();
});
