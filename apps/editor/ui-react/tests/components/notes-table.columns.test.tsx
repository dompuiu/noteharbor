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
  } = columnsSupport;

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

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: () => void;
    };
  } => {
    const ROW_HEIGHT = 43,
      returnValue = {
        default: ({
          count,
        }: {
          readonly count: number;
        }): {
          getTotalSize: () => number;
          getVirtualItems: () => {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[];
          measureElement: () => void;
          scrollToIndex: () => void;
          scrollToOffset: () => void;
        } => {
          const returnValue = {
            getTotalSize: (): number => count * ROW_HEIGHT,
            getVirtualItems: (): {
              end: number;
              index: number;
              key: number;
              size: number;
              start: number;
            }[] => {
              const returnValue = Array.from({ length: count }, (_, index) => {
                const returnValue = {
                  end: (index + 1) * ROW_HEIGHT,
                  index,
                  key: index,
                  size: ROW_HEIGHT,
                  start: index * ROW_HEIGHT,
                };
                return returnValue;
              });
              return returnValue;
            },
            measureElement: (): void => {},
            scrollToIndex: (): void => {},
            scrollToOffset: (): void => {},
          };
          return returnValue;
        },
      };
    return returnValue;
  },
);

describe("notes table columns", () => {
  test("every cell carries its column's class, so one CSS rule reaches every column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("AAAA");

      assertRowCellClasses(container, [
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
      ]);
    });
  });

  test("the Columns control opens the hideable columns as checkboxes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const button = await columnsButton();

      assertColumnsControlIdle(button);

      {
        const { user, dialog } = await openPicker();

        await assertColumnsPickerContents(button, user, dialog);
      }
    });
  });

  test("unchecking a column hides its header and every cell", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      await user.click(columnCheckbox("Serial"));

      assertSerialColumnHidden();

      await user.click(columnCheckbox("Serial"));

      await assertSerialColumnShown();
    });
  });

  test("the last visible data column cannot be hidden", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      await verifyColumnLockSequence(user);
    });
  });

  test("permanent columns stay rendered when every hideable column is hidden", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });
});
