import { describe, expect, test, vi } from "vitest";
import columnPanAssertions from "./notes-table.column-pan.assertions";
import columnPanSupport from "./notes-table.column-pan.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const {
    OVERFLOW_WINDOW_WIDTH,
    renderTable,
    requireElement,
    setupTest,
    stubWindowWidth,
  } = columnPanSupport,
  {
    assertRightPinShadow,
    assertStickyBodyCell,
    assertStickyHeaderCell,
    verifyNarrowViewMenu,
  } = columnPanAssertions,
  runStickyCellsTest = async function runStickyCellsTest(): Promise<void> {
    const { container } = renderTable();

    await screen.findByText("ZZTEST");

    assertStickyHeaderCell(container);
    assertStickyBodyCell(container);
  },
  runRightPinShadowTest =
    async function runRightPinShadowTest(): Promise<void> {
      const { container } = renderTable();

      await screen.findByText("ZZTEST");

      assertRightPinShadow(container);
    },
  expectBulkBar = function expectBulkBar(
    container: LockedHTMLElement,
    hasBulkBar: boolean,
  ): void {
    const content = requireElement(
      container.querySelector(".table-scroll-content"),
      "scroll content",
    );

    expect(content.classList.contains("has-bulk-bar")).toBe(hasBulkBar);
  },
  runBulkPillRangeTest = async function runBulkPillRangeTest(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("ZZTEST");

    expectBulkBar(container, false);

    await user.click(screen.getByRole("checkbox", { name: "Select ZZTEST" }));

    expectBulkBar(container, true);
  },
  runNarrowMenuTest = async function runNarrowMenuTest(): Promise<void> {
    stubWindowWidth(OVERFLOW_WINDOW_WIDTH);
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("ZZTEST");

    await verifyNarrowViewMenu(container, user);
  },
  registerColumnPanTestsOne = function registerColumnPanTestsOne(): void {
    test("pins the row actions to the right edge, header and body", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runStickyCellsTest);
    });

    test("shows the right pin's shadow only while content is panned under it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRightPinShadowTest);
    });
  },
  registerColumnPanTestsTwo = function registerColumnPanTestsTwo(): void {
    test("reserves the bulk pill's height in the scroll range", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runBulkPillRangeTest);
    });

    test("folds the view controls into one menu on a narrow card", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNarrowMenuTest);
    });
  };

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
    await import("./notes-table.column-pan.virtualizer");
  return virtualizerModule;
});

describe("notes table column panning", () => {
  registerColumnPanTestsOne();
  registerColumnPanTestsTwo();
});
