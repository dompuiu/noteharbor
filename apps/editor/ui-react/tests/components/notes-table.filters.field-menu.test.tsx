import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import assertionsModule from "./notes-table.filters.assertions";
import filterBarModule from "../support/filter-bar";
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

const { filterFieldButton } = filterBarModule,
  { expectThreeWrappedUnits } = assertionsModule,
  {
    chooseField,
    commitAddChip,
    commitChip,
    filterChips,
    openFilterFieldMenu,
    renderTable,
    setupFiltersTable,
    setupTest,
  } = setupModule,
  {
    expectThirdUnitLabelAndConnector,
    expectUnitLabelsAndConnectors,
    filterInput,
    latchAdd,
    pressKeyAndExpectFocus,
  } = supportModule;

describe("notes table filter chips", () => {
  test("the table opens with one filter field and no chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");

      expect(filterFieldButton()).toHaveTextContent("Catalog");
      expect(
        screen.getByRole("searchbox", { name: "Filter Catalog" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
      // No chips yet, so the idle hint states the commit model in their slot.
      expect(document.querySelector(".table-filter-chips")).toBeNull();
      expect(document.querySelector(".table-filter-hint")).toHaveTextContent(
        "New values replace every filter",
      );
    });
  });

  test("the filter field carries an id and a name the browser can see", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");

      const input = screen.getByRole("searchbox", {
        name: "Filter Catalog",
      });

      expect(input.id).not.toBe("");
      expect(input).toHaveAttribute("name", "filter");
    });
  });

  test("the field menu marks the current field and focuses the input after a pick", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await user.click(filterFieldButton());

      {
        const menu = screen.getByRole("menu", { name: "Filter field" });

        expect(
          within(menu).getByRole("menuitemradio", { name: "Catalog" }),
        ).toHaveAttribute("aria-checked", "true");

        await user.click(
          within(menu).getByRole("menuitemradio", { name: "Serial" }),
        );
      }

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(filterFieldButton()).toHaveTextContent("Serial");
      expect(
        screen.getByRole("searchbox", { name: "Filter Serial" }),
      ).toHaveFocus();
    });
  });

  test("arrow keys walk the field menu and Home/End jump to the ends", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable(),
        { checked, checkedIndex, choices } = await openFilterFieldMenu(user);

      expect(checked).toHaveFocus();

      await pressKeyAndExpectFocus(
        user,
        "{ArrowDown}",
        choices[(checkedIndex + 1) % choices.length],
      );
      await pressKeyAndExpectFocus(user, "{ArrowUp}", checked);
      await pressKeyAndExpectFocus(user, "{End}", choices.at(-1));
      await pressKeyAndExpectFocus(user, "{Home}", choices[0]);
    });
  });

  test("enter commits a chip and clears the draft", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      expect(
        screen.getByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Remove Company PMG" }),
      ).toBeInTheDocument();
      // The first chip replaces the idle hint.
      expect(screen.queryByText(/^Pick a field/)).toBeNull();
      expect(filterInput("Company")).toHaveValue("");
    });
  });

  test("a committed chip filters the rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();
    });
  });

  test("typing alone does not filter until Enter", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await chooseField(user, "Company");
      await user.type(filterInput("Company"), "PCGS");

      // No chip, no rows hidden: the draft is not a filter yet.
      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /^Edit Company/ }),
      ).toBeNull();

      await user.keyboard("{Enter}");

      await expect(
        screen.findByRole("button", {
          name: "Edit Company filter PCGS",
        }),
      ).resolves.toBeInTheDocument();

      await waitFor(() => {
        expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
      });

      expect(screen.getByText("BBBB")).toBeInTheDocument();
    });
  });

  test("add mode keeps two chips on one field ORed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      await latchAdd(user);
      await commitChip(user, "Company", "PCGS");

      expect(screen.getByText("or")).toBeInTheDocument();
      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(screen.getByText("BBBB")).toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();
    });
  });

  test("chips on different fields are ANDed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      // Replace clears the rail, so combining fields needs the Add latch.
      await latchAdd(user);
      await commitChip(user, "Serial", "SER-3");

      expect(screen.getByText("and")).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
      });

      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();
    });
  });

  // The chip line wraps between units, so the connector and the field label
  // Have to travel with the chip they introduce: a wrapped line may begin with
  // "AND Company PM" but the previous line never ends on a bare "and". One chip
  // Per unit is also what lets a long ORed run wrap between chips rather than
  // Overflow past the chip block.
  test("a connector and a label are welded to their chip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      // Two values on one field need Add: Replace would swap the first chip.
      await commitAddChip(user, "Company", "PCGS");
      await commitChip(user, "Serial", "SER-3");

      // Three chips, three wrapping units: the OR run and the ANDed field each
      // Break between chips.
      {
        const chips = filterChips(),
          units = expectThreeWrappedUnits(chips);

        expect(chips.querySelector(":scope > .table-filter-and")).toBeNull();

        // The second value of a field leads with "or", the first with its label,
        // And the next field leads with "and" plus its label.
        expectUnitLabelsAndConnectors(units);
        expectThirdUnitLabelAndConnector(units);
      }
    });
  });
});
