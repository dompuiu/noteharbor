import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import scanningSupport from "./notes-table.scanning.support";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const {
    bodyDenominations,
    headerCell,
    renderLoadedTable,
    renderTable,
    requireElement,
    setupTest,
  } = scanningSupport,
  ASCENDING_ROWS = ["AAAA", "BBBB", "CCCC"],
  DESCENDING_ROWS = ["CCCC", "BBBB", "AAAA"],
  expectRowOrder = function expectRowOrder(
    container: LockedHTMLElement,
    expected: readonly string[],
  ): void {
    expect(bodyDenominations(container)).toStrictEqual(expected);
  },
  expectColumnSort = function expectColumnSort(
    column: string,
    sort: string,
  ): void {
    expect(headerCell(column)).toHaveAttribute("aria-sort", sort);
  },
  headerSortsDisplayOrder =
    async function headerSortsDisplayOrder(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("AAAA");

      expectRowOrder(container, ASCENDING_ROWS);
      await user.click(screen.getByRole("button", { name: "#" }));
      expectRowOrder(container, DESCENDING_ROWS);
      await user.click(screen.getByRole("button", { name: "#" }));
      expectRowOrder(container, ASCENDING_ROWS);
    },
  exposesSortStateThrough =
    async function exposesSortStateThrough(): Promise<void> {
      const { user } = await renderLoadedTable();

      expectColumnSort("#", "ascending");
      expectColumnSort("Denomination", "none");
      await user.click(screen.getByRole("button", { name: "Denomination" }));
      expectColumnSort("#", "none");
      expectColumnSort("Denomination", "ascending");
      await user.click(screen.getByRole("button", { name: "Denomination" }));
      expectColumnSort("Denomination", "descending");
    },
  arrowGlyphsOutHeader = async function arrowGlyphsOutHeader(): Promise<void> {
    const { container, user } = await renderLoadedTable();

    await user.click(screen.getByRole("button", { name: "Denomination" }));
    await user.click(screen.getByRole("button", { name: "Denomination" }));

    expect(
      requireElement(container.querySelector("thead")).textContent,
    ).not.toMatch(/[▲▼]/);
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
    await import("./notes-table.scanning.virtualizer");
  return virtualizerModule;
});

describe("notes table scanning", () => {
  test("the # header sorts by display order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, headerSortsDisplayOrder);
  });

  test("exposes the sort state through aria-sort, not arrow text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, exposesSortStateThrough);
  });

  test("keeps arrow glyphs out of the header text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, arrowGlyphsOutHeader);
  });
});
