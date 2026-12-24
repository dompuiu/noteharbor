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
  } = supportModule,
  runModeFocusOrderTest =
    async function runModeFocusOrderTest(): Promise<void> {
      const user = await setupFiltersTable();
      await user.click(filterInput("Catalog"));

      expect(filterInput("Catalog")).toHaveFocus();

      // The mode control is the field's own trailing hint, so it is the next
      // Stop; the idle rail sentence is prose, not a stop.
      await user.tab();

      expect(filterModeButton("Add")).toHaveFocus();

      await user.tab();

      expect(addNoteButton()).toHaveFocus();
    },
  buttonNamed = function buttonNamed(name: string): HTMLElement {
    return screen.getByRole("button", { name });
  },
  chipTabTargets = function chipTabTargets(): HTMLElement[] {
    return [
      buttonNamed("Edit Company filter PMG"),
      buttonNamed("Remove Company PMG"),
      buttonNamed("Edit Serial filter SER-3"),
      buttonNamed("Remove Serial SER-3"),
      buttonNamed("Clear all"),
      addNoteButton(),
      buttonNamed("Find in this view"),
      buttonNamed("Reset view"),
      columnsButton(),
    ];
  },
  runChipTabOrderTest = async function runChipTabOrderTest(): Promise<void> {
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "PMG");
    await commitAddChip(user, "Serial", "SER-3");
    await user.click(filterInput("Serial"));
    await user.tab();

    // The setup latched Add, so the next flip targets Replace.
    expect(filterModeButton("Replace")).toHaveFocus();

    await expectTabOrder(user, chipTabTargets());
  },
  shiftTabTargets = function shiftTabTargets(): HTMLElement[] {
    return [
      buttonNamed("Find in this view"),
      addNoteButton(),
      buttonNamed("Clear all"),
      buttonNamed("Remove Company PMG"),
      buttonNamed("Edit Company filter PMG"),
      filterModeButton("Add"),
      filterInput("Company"),
    ];
  },
  runShiftTabOrderTest = async function runShiftTabOrderTest(): Promise<void> {
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "PMG");
    columnsButton().focus();
    await user.tab({ shift: true });

    expect(screen.getByRole("button", { name: "Reset view" })).toHaveFocus();

    await expectShiftTabOrder(user, shiftTabTargets());
  },
  registerTabOrderTestsOne = function registerTabOrderTestsOne(): void {
    test("tab leaves the field for the mode control, then Add note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runModeFocusOrderTest);
    });

    test("tab walks the chips before Add note, Find, Reset view and Columns", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runChipTabOrderTest);
    });
  },
  registerTabOrderTestsTwo = function registerTabOrderTestsTwo(): void {
    test("shift+Tab walks the chips back to the filter field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runShiftTabOrderTest);
    });
  };

describe("notes table filter bar tab order", () => {
  registerTabOrderTestsOne();
  registerTabOrderTestsTwo();
});
