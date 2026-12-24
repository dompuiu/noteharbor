import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import columnsAssertionsSupport from "./notes-table.columns.assertions.support";
import columnsSupport from "./notes-table.columns.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { filterTableBy } = columnsAssertionsSupport,
  { hideColumnsFromPicker, renderTable, setupTest } = columnsSupport,
  filterToCompanyAndWait = async function filterToCompanyAndWait(): Promise<
    ReturnType<typeof userEvent.setup>
  > {
    renderTable();
    await screen.findByText("AAAA");
    const user = userEvent.setup();

    await filterTableBy(user, "Company", "PMG");

    await waitFor(() => {
      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
    });
    return user;
  },
  runHideFilteredColumnTest =
    async function runHideFilteredColumnTest(): Promise<void> {
      const user = await filterToCompanyAndWait();

      expect(
        screen.getByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeInTheDocument();

      await hideColumnsFromPicker(user, ["Company"]);

      expect(
        screen.queryByRole("button", { name: /^Edit Company filter/ }),
      ).not.toBeInTheDocument();

      await screen.findByText("BBBB");
    },
  runSortedColumnHideTest =
    async function runSortedColumnHideTest(): Promise<void> {
      renderTable();
      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "Company" }));

      expect(screen.getByRole("button", { name: "#" })).toBeInTheDocument();

      await hideColumnsFromPicker(user, ["Company"]);
      {
        const idHeader = screen.getByRole("columnheader", { name: /^#/ });

        expect(idHeader).toHaveAttribute("aria-sort", "ascending");
        expect(idHeader.querySelector(".sort-chevron")).not.toBeNull();
      }
    },
  expectCatalogSortAscending = function expectCatalogSortAscending(): void {
    const catalogHeader = screen.getByRole("columnheader", {
      name: "Catalog #",
    });

    expect(catalogHeader).toHaveAttribute("aria-sort", "ascending");
    expect(catalogHeader.querySelector(".sort-chevron")).not.toBeNull();
  },
  runHashColumnHideTest =
    async function runHashColumnHideTest(): Promise<void> {
      renderTable();
      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await hideColumnsFromPicker(user, ["#"]);

      expect(
        screen.queryByRole("columnheader", { name: /^#/ }),
      ).not.toBeInTheDocument();

      // The old sort key is no longer rendered, so the table falls back to the
      // First visible sortable column instead of sorting by a hidden one.
      expectCatalogSortAscending();
    },
  registerFilterSortTestsOne = function registerFilterSortTestsOne(): void {
    test("hiding a filtered column clears its filter and chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runHideFilteredColumnTest);
    });

    test("hiding the sorted column returns the table to # ascending", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSortedColumnHideTest);
    });
  },
  registerFilterSortTestsTwo = function registerFilterSortTestsTwo(): void {
    test("hiding the # column moves the sort to a rendered sortable column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runHashColumnHideTest);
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

describe("notes table columns filter and sort", () => {
  registerFilterSortTestsOne();
  registerFilterSortTestsTwo();
});
