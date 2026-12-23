import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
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

const { commitAddChip, commitChip, setupFiltersTable, setupTest } = setupModule,
  {
    addNoteButton,
    columnsButton,
    expectShiftTabOrder,
    expectTabOrder,
    filterInput,
    filterModeButton,
  } = supportModule;

describe("notes table filter bar tab order", () => {
  test("tab leaves the field for the mode control, then Add note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await user.click(filterInput("Catalog"));

      expect(filterInput("Catalog")).toHaveFocus();

      // The mode control is the field's own trailing hint, so it is the next
      // Stop; the idle rail sentence is prose, not a stop.
      await user.tab();

      expect(filterModeButton("Add")).toHaveFocus();

      await user.tab();

      expect(addNoteButton()).toHaveFocus();
    });
  });

  test("tab walks the chips before Add note, Find, Reset view and Columns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      await commitAddChip(user, "Serial", "SER-3");

      {
        const firstValue = screen.getByRole("button", {
            name: "Edit Company filter PMG",
          }),
          firstRemove = screen.getByRole("button", {
            name: "Remove Company PMG",
          }),
          secondValue = screen.getByRole("button", {
            name: "Edit Serial filter SER-3",
          }),
          secondRemove = screen.getByRole("button", {
            name: "Remove Serial SER-3",
          }),
          clearAll = screen.getByRole("button", { name: "Clear all" }),
          resetView = screen.getByRole("button", { name: "Reset view" });

        await user.click(filterInput("Serial"));
        await user.tab();

        // The setup latched Add, so the next flip targets Replace.
        expect(filterModeButton("Replace")).toHaveFocus();

        await expectTabOrder(user, [
          firstValue,
          firstRemove,
          secondValue,
          secondRemove,
          clearAll,
          addNoteButton(),
          screen.getByRole("button", { name: "Find in this view" }),
          resetView,
          columnsButton(),
        ]);
      }
    });
  });

  test("shift+Tab walks the chips back to the filter field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");

      {
        const clearAll = screen.getByRole("button", { name: "Clear all" }),
          firstValue = screen.getByRole("button", {
            name: "Edit Company filter PMG",
          }),
          firstRemove = screen.getByRole("button", {
            name: "Remove Company PMG",
          });

        columnsButton().focus();
        await user.tab({ shift: true });

        expect(
          screen.getByRole("button", { name: "Reset view" }),
        ).toHaveFocus();

        await expectShiftTabOrder(user, [
          screen.getByRole("button", { name: "Find in this view" }),
          addNoteButton(),
          clearAll,
          firstRemove,
          firstValue,
          filterModeButton("Add"),
          filterInput("Company"),
        ]);
      }
    });
  });
});
