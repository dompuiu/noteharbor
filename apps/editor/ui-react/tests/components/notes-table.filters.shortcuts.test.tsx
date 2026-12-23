import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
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
    commitChip,
    readSavedTableState,
    renderTable,
    setupFiltersTable,
    setupTest,
  } = setupModule,
  { openFindSearch } = supportModule;

describe("notes table filter chips", () => {
  test("hiding a filtered column drops its chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      await user.click(screen.getByRole("button", { name: /Columns/ }));
      await user.click(screen.getByRole("checkbox", { name: "Company" }));

      expect(
        screen.queryByRole("button", { name: /^Edit Company/ }),
      ).toBeNull();
      await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
    });
  });

  test("escape above the table clears the chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      // Clicking the page chrome above the table leaves focus on <body>.
      await user.click(screen.getByRole("heading", { name: "Test" }));

      expect(document.body).toHaveFocus();

      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("button", { name: /^Edit Company/ }),
      ).toBeNull();
      await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
    });
  });

  test("escape on a header sort control keeps the chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      {
        const sort = screen.getByRole("button", { name: "Denomination" });
        sort.focus();
        await user.keyboard("{Escape}");

        expect(sort).toHaveFocus();
      }

      expect(
        screen.getByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeInTheDocument();
    });
  });

  test("reset view clears the chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      await user.click(screen.getByRole("button", { name: "Reset view" }));

      expect(
        screen.queryByRole("button", { name: /^Edit Company/ }),
      ).toBeNull();
      await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
    });
  });

  test("the / key focuses the filter field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await user.keyboard("/");

      expect(
        screen.getByRole("searchbox", { name: "Filter Catalog" }),
      ).toHaveFocus();
    });
  });

  test("filters are never written to saved table state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      // Filtering alone is not a structural change, so nothing is saved yet.
      expect(localStorage.getItem("noteharbor.notesTableState.1")).toBeNull();

      // A structural change saves the payload, and it still carries no filters.
      await user.click(screen.getByRole("button", { name: "Denomination" }));

      await waitFor(() => {
        const savedState = readSavedTableState(1),
          savedKeys = Object.keys(savedState);
        savedKeys.sort(
          (left, right) => Number(left > right) - Number(left < right),
        );

        expect(savedKeys).toStrictEqual([
          "sortDirection",
          "sortKey",
          "visibleColumnKeys",
        ]);
      });

      expect(
        localStorage.getItem("noteharbor.notesTableState.1"),
      ).not.toContain("PMG");
    });
  });

  test("find recomputes when filters change and survives their clear", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      {
        const input = await openFindSearch(user);
        await user.type(input, "SER-");

        await waitFor(() => {
          expect(screen.getByText("1 of 2")).toBeInTheDocument();
        });

        // The chips stay on their line while find holds the field: find is scoped
        // To the current view, and clearing a condition re-runs the query.
        await user.click(screen.getByRole("button", { name: "Clear all" }));

        await waitFor(() => {
          expect(screen.getByText("1 of 3")).toBeInTheDocument();
        });

        expect(input).toHaveValue("SER-");
      }
    });
  });

  test("a saved filter does not come back on a reload", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(
        "noteharbor.notesTableState.1",
        JSON.stringify({
          filters: { grading_company: "PMG" },
          sortDirection: "asc",
          sortKey: "id",
          visibleColumnKeys: ["id", "denomination"],
        }),
      );

      renderTable();

      await screen.findByText("AAAA");

      expect(screen.getByText("BBBB")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /^Edit Company/ }),
      ).toBeNull();
    });
  });
});
