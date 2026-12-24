import { describe, expect, test, vi } from "vitest";
import columnsAssertionsSupport from "./notes-table.columns.assertions.support";
import columnsSupport from "./notes-table.columns.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";

const {
    assertColumnsControlIdle,
    assertColumnsPickerContents,
    assertPermanentColumnsRendered,
    assertPermanentRowControlsRendered,
    assertRowCellClasses,
    assertSerialColumnHidden,
    assertSerialColumnShown,
    verifyColumnLockSequence,
  } = columnsAssertionsSupport,
  {
    columnCheckbox,
    columnsButton,
    hideColumns,
    openPicker,
    renderTable,
    setupTest,
  } = columnsSupport,
  COLUMN_KEYS = [
    "reorder",
    "selection",
    "id",
    "thumbnail",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
    "actions",
  ],
  runCellClassesTest = async function runCellClassesTest(): Promise<void> {
    const { container } = renderTable();

    await screen.findByText("AAAA");
    assertRowCellClasses(container, COLUMN_KEYS);
  },
  runPickerContentsTest =
    async function runPickerContentsTest(): Promise<void> {
      renderTable();
      await screen.findByText("AAAA");
      const button = await columnsButton();

      assertColumnsControlIdle(button);
      {
        const { user, dialog } = await openPicker();

        await assertColumnsPickerContents(button, user, dialog);
      }
    },
  runColumnHideTest = async function runColumnHideTest(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");
    const { user } = await openPicker();

    await user.click(columnCheckbox("Serial"));
    assertSerialColumnHidden();
    await user.click(columnCheckbox("Serial"));
    await assertSerialColumnShown();
  },
  runColumnLockTest = async function runColumnLockTest(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");
    const { user } = await openPicker();

    await verifyColumnLockSequence(user);
  },
  runPermanentColumnsTest =
    async function runPermanentColumnsTest(): Promise<void> {
      renderTable();
      await screen.findByText("AAAA");
      const { user } = await openPicker();

      await hideColumns(user, [
        "#",
        "Denomination",
        "Date",
        "Company",
        "Grade",
        "Serial",
      ]);

      assertPermanentColumnsRendered();
      assertPermanentRowControlsRendered();
    },
  registerColumnTestsOne = function registerColumnTestsOne(): void {
    test("every cell carries its column's class, so one CSS rule reaches every column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCellClassesTest);
    });

    test("the Columns control opens the hideable columns as checkboxes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runPickerContentsTest);
    });

    test("unchecking a column hides its header and every cell", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runColumnHideTest);
    });
  },
  registerColumnTestsTwo = function registerColumnTestsTwo(): void {
    test("the last visible data column cannot be hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runColumnLockTest);
    });

    test("permanent columns stay rendered when every hideable column is hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runPermanentColumnsTest);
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

describe("notes table columns", () => {
  registerColumnTestsOne();
  registerColumnTestsTwo();
});
