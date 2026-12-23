import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import collectionSwitchSupport from "./notes-table.collection-switch.support";
import runWithSetupModule from "../support/run-with-setup";

var {
  collectionTable,
  expectScrollReset,
  panTableScroller,
  scrollToOffsetMock,
  setupTest,
  switchCollectionsWithFindOpen,
} = collectionSwitchSupport;

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 }));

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
      scrollToOffset: (arguments__0: number) => void;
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
        scrollToOffset: (arguments__0: number) => void;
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
          scrollToOffset: (...arguments_: readonly [number]): void => {
            scrollToOffsetMock(...arguments_);
          },
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("notes table collection switch scroll reset", () => {
  test("switching collections resets horizontal and vertical scroll to the start", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container, rerender } = render(collectionTable(1));

      await screen.findByText("C1-N101");
      panTableScroller(container);

      scrollToOffsetMock.mockClear();

      rerender(collectionTable(2));

      await screen.findByText("C2-N201");

      await waitFor(() => {
        expectScrollReset(container);
      });

      // The virtualized rows render through the table scroller, so its offset
      // Has to reset too — otherwise the new collection opens part-way down its
      // Rows.
      expect(scrollToOffsetMock).toHaveBeenCalledWith(0);
    });
  });

  test("switching collections closes and clears the find bar", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container, rerender } = render(collectionTable(1));

      await screen.findByText("C1-N101");
      await switchCollectionsWithFindOpen({ container, rerender });

      await expect(
        screen.findByRole("searchbox", { name: "Find notes in this view" }),
      ).resolves.toHaveValue("");
    });
  });
});
