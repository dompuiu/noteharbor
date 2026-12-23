import { describe, expect, test, vi } from "vitest";
import pinningHarnessModule from "./notes-table-pinning-harness";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";

const ROW_HEIGHT = 43,
  {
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
  } = pinningHarnessModule;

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
    const returnValue = {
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

describe("notes table pinned identity columns", () => {
  test("keeps the control widths exact and gives every data column a width", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");

      {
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
      }
    });
  });

  test("keeps the control widths when tags is hidden", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("pins the drag cell, selection, display order, thumbnail and catalog at accumulated left offsets", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("Fr. 2300");

      const reorder = requireElement(
          screen.getByLabelText("Reorder $1").closest("td"),
        ),
        selection = requireElement(
          screen.getByLabelText("Select $1").closest("td"),
        ),
        order = requireElement(
          screen.getByRole("cell", { name: "1" }).closest("td"),
        ),
        thumbnail = requireElement(
          screen.getByAltText("$1 front").closest("td"),
        ),
        catalog = requireElement(screen.getByText("Fr. 2300").closest("td"));

      expectPinnedOffsets({ catalog, order, reorder, selection, thumbnail });
      expectPinnedEndMarker({ catalog, order, thumbnail });
    });
  });

  test("pins the matching header cells at the same offsets", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");

      {
        const reorderHeader = requireElement(
          container.querySelector<HTMLElement>(":scope thead th.drag-cell"),
        );

        expect(
          reorderHeader.style.getPropertyValue("--table-sticky-left"),
        ).toBe("0px");
      }

      expect(
        requireElement(
          screen.getByText("#").closest("th"),
        ).style.getPropertyValue("--table-sticky-left"),
      ).toBe("68px");
      expect(
        requireElement(
          screen.getByText("Front").closest("th"),
        ).style.getPropertyValue("--table-sticky-left"),
      ).toBe("116px");
      expect(
        requireElement(
          screen.getByText("Catalog #").closest("th"),
        ).style.getPropertyValue("--table-sticky-left"),
      ).toBe("184px");
    });
  });
});
