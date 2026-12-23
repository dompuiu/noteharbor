import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import filterBarModule from "../support/filter-bar";
import hardeningSupport from "./notes-table.hardening.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  {
    LONG_CHIP_VALUE_LENGTH,
    SLOW_TEST_TIMEOUT_MS,
    note,
    renderTable,
    setupTest,
  } = hardeningSupport,
  { chooseFilterField } = filterBarModule,
  { getNotes } = apiModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getCollections: vi.fn(),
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

describe("notes table hardening: a long filter chip", () => {
  test(
    "keeps the whole value in the chip's tooltip and still reads as a control",
    async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          longValue = `denomination ${"x".repeat(LONG_CHIP_VALUE_LENGTH)}`;
        vi.mocked(getNotes).mockResolvedValue({
          notes: [note(1, { denomination: "AAAA" })],
        });

        renderTable();

        await screen.findByText("AAAA");
        await chooseFilterField(user, "Denomination");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          String.raw`${longValue}{Enter}`,
        );

        // The chip clips to the rail, so the tooltip is the only place the whole
        // Value survives — and it must not lose the hint that the chip is a button.
        {
          const chip = screen.getByRole("button", {
            name: `Edit Denomination filter ${longValue}`,
          });

          expect(chip).toHaveAttribute(
            "title",
            `Edit Denomination filter: ${longValue}`,
          );
        }
      });
    },
    SLOW_TEST_TIMEOUT_MS,
  );
});

describe("notes table hardening: the result count", () => {
  test("announces the filtered count politely and counts one note in the singular", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [note(1, { denomination: "AAAA" })],
      });

      renderTable();

      const summary = await screen.findByText(
        "Showing 1 of 1 note · sorted by # ascending",
      );

      expect(summary).toHaveAttribute("aria-live", "polite");
      expect(summary).toHaveAttribute("aria-atomic", "true");
    });
  });

  test("keeps the plural once the collection holds more than one note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [note(1), note(2)],
      });

      renderTable();

      await expect(
        screen.findByText("Showing 2 of 2 notes · sorted by # ascending"),
      ).resolves.toBeInTheDocument();
    });
  });
});
