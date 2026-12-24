import { describe, expect, test, vi } from "vitest";
import pinningHarnessModule from "./notes-table-pinning-harness";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";

const {
    LEADING_COLUMN_COUNT,
    PX_SUFFIX,
    WIDE_SCROLLER_WIDTH,
    columnGroupWidths,
    expectPinnedEndMarker,
    expectPinnedOffsets,
    parseWidth,
    renderTable,
    requireElement,
    setupTest,
  } = pinningHarnessModule,
  expectPinnedColumnWidths = function expectPinnedColumnWidths(
    container: LockedHTMLElement,
  ): void {
    const widths = columnGroupWidths(container);
    // Reorder, selection, id, thumbnail

    expect(widths.slice(0, LEADING_COLUMN_COUNT)).toStrictEqual([
      "24px",
      "44px",
      "48px",
      "68px",
    ]);
    expect(widths.every((width) => width.endsWith(PX_SUFFIX))).toBe(true);
    expect(widths.every((width) => parseWidth(width) > 0)).toBe(true);
    // Every column, including the scrollbar gutter, adds up to the table width
    // So the browser has no leftover to spread across the fixed columns.
    expect(
      widths.reduce((total, width) => total + parseWidth(width), 0),
    ).toBeCloseTo(WIDE_SCROLLER_WIDTH);
  },
  controlWidthsExactGives =
    async function controlWidthsExactGives(): Promise<void> {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");
      expectPinnedColumnWidths(container);
    },
  controlWidthsTagsHidden =
    async function controlWidthsTagsHidden(): Promise<void> {
      localStorage.setItem(
        "noteharbor.notesTableState.1",
        JSON.stringify({
          sortDirection: "asc",
          sortKey: "id",
          visibleColumnKeys: ["id", "denomination", "serial"],
        }),
      );

      const { container } = renderTable();
      await screen.findByText("Fr. 2300");

      expect(
        columnGroupWidths(container).slice(0, LEADING_COLUMN_COUNT),
      ).toStrictEqual(["24px", "44px", "48px", "68px"]);
    },
  collectPinnedCells = function collectPinnedCells(): {
    readonly catalog: LockedHTMLElement;
    readonly order: LockedHTMLElement;
    readonly reorder: LockedHTMLElement;
    readonly selection: LockedHTMLElement;
    readonly thumbnail: LockedHTMLElement;
  } {
    const reorder = requireElement(
        screen.getByLabelText("Reorder $1").closest("td"),
      ),
      selection = requireElement(
        screen.getByLabelText("Select $1").closest("td"),
      ),
      order = requireElement(
        screen.getByRole("cell", { name: "1" }).closest("td"),
      ),
      thumbnail = requireElement(screen.getByAltText("$1 front").closest("td")),
      catalog = requireElement(screen.getByText("Fr. 2300").closest("td"));
    return { catalog, order, reorder, selection, thumbnail };
  },
  pinsDragCellSelection =
    async function pinsDragCellSelection(): Promise<void> {
      renderTable();
      await screen.findByText("Fr. 2300");

      const cells = collectPinnedCells();
      expectPinnedOffsets(cells);
      expectPinnedEndMarker(cells);
    },
  expectHeaderStickyLeft = function expectHeaderStickyLeft(
    heading: string,
    expected: string,
  ): void {
    const header = requireElement(screen.getByText(heading).closest("th"));

    expect(header.style.getPropertyValue("--table-sticky-left")).toBe(expected);
  },
  expectReorderHeaderStickyLeft = function expectReorderHeaderStickyLeft(
    container: LockedHTMLElement,
  ): void {
    const reorderHeader = requireElement(
      container.querySelector<HTMLElement>(":scope thead th.drag-cell"),
    );

    expect(reorderHeader.style.getPropertyValue("--table-sticky-left")).toBe(
      "0px",
    );
  },
  pinsMatchingHeaderCells =
    async function pinsMatchingHeaderCells(): Promise<void> {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");

      expectReorderHeaderStickyLeft(container);
      expectHeaderStickyLeft("#", "68px");
      expectHeaderStickyLeft("Front", "116px");
      expectHeaderStickyLeft("Catalog #", "184px");
    },
  registerNotesTablePinnedA = function registerNotesTablePinnedA(): void {
    test("keeps the control widths exact and gives every data column a width", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, controlWidthsExactGives);
    });

    test("keeps the control widths when tags is hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, controlWidthsTagsHidden);
    });

    test("pins the drag cell, selection, display order, thumbnail and catalog at accumulated left offsets", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pinsDragCellSelection);
    });
  },
  registerNotesTablePinnedB = function registerNotesTablePinnedB(): void {
    test("pins the matching header cells at the same offsets", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pinsMatchingHeaderCells);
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
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table pinned identity columns", () => {
  registerNotesTablePinnedA();
  registerNotesTablePinnedB();
});
