import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import pinningHarnessModule from "./notes-table-pinning-harness";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  {
    DRAG_PAN_SCROLL_LEFT,
    armHorizontalOverflow,
    exerciseKeyboardPan,
    exerciseScrollShadow,
    pointerEvent,
    renderTable,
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

describe("notes table pinned column panning", () => {
  test("shows the pan shadow only while the columns are scrolled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");
      exerciseScrollShadow(container);
    });
  });

  test("keeps the shadow state in sync when the keyboard pans", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("Fr. 2300");
      await exerciseKeyboardPan(container, user);
    });
  });

  test("a pinned cell stays a pan surface", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        catalog = await screen.findByText("Fr. 2300"),
        scroller = armHorizontalOverflow(container);

      catalog.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
      catalog.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
      });

      expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
    });
  });
});
