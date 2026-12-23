import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import scanningSupport from "./notes-table.scanning.support";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 48,
  {
    bodyDenominations,
    headerCell,
    renderLoadedTable,
    renderTable,
    requireElement,
    setupTest,
  } = scanningSupport;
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

describe("notes table scanning", () => {
  test("the # header sorts by display order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("AAAA");

      expect(bodyDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
      ]);

      await user.click(screen.getByRole("button", { name: "#" }));

      expect(bodyDenominations(container)).toStrictEqual([
        "CCCC",
        "BBBB",
        "AAAA",
      ]);

      await user.click(screen.getByRole("button", { name: "#" }));

      expect(bodyDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
      ]);
    });
  });

  test("exposes the sort state through aria-sort, not arrow text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user } = await renderLoadedTable();

      expect(headerCell("#")).toHaveAttribute("aria-sort", "ascending");
      expect(headerCell("Denomination")).toHaveAttribute("aria-sort", "none");

      await user.click(screen.getByRole("button", { name: "Denomination" }));

      expect(headerCell("#")).toHaveAttribute("aria-sort", "none");
      expect(headerCell("Denomination")).toHaveAttribute(
        "aria-sort",
        "ascending",
      );

      await user.click(screen.getByRole("button", { name: "Denomination" }));

      expect(headerCell("Denomination")).toHaveAttribute(
        "aria-sort",
        "descending",
      );
    });
  });

  test("keeps arrow glyphs out of the header text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container, user } = await renderLoadedTable();

      await user.click(screen.getByRole("button", { name: "Denomination" }));
      await user.click(screen.getByRole("button", { name: "Denomination" }));

      expect(
        requireElement(container.querySelector("thead")).textContent,
      ).not.toMatch(/[▲▼]/);
    });
  });
});
