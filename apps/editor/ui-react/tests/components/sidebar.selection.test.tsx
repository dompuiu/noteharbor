import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import sidebarSelectionSupport from "./sidebar.selection.support";

const ROW_HEIGHT = 43,
  {
    closeRailWithEscape,
    expectCursorPaintCleared,
    expectRailOpenWithSelection,
    renderAndOpenNoteRowRail,
    setupTest,
  } = sidebarSelectionSupport;
vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      deleteNote: vi.fn(),
      deleteShowcase: vi.fn(),
      getCollections: vi.fn(),
      getNotes: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNotes: vi.fn(),
      reorderShowcases: vi.fn(),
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
            const returnValue = Array.from(
              { length: count },
              (
                _,
                index,
              ): {
                end: number;
                index: number;
                key: number;
                size: number;
                start: number;
              } => {
                const returnValue = {
                  end: (index + 1) * ROW_HEIGHT,
                  index,
                  key: index,
                  size: ROW_HEIGHT,
                  start: index * ROW_HEIGHT,
                };
                return returnValue;
              },
            );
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

describe("sidebar selection", () => {
  test("b opens the rail without dropping the selection or the row focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { checkbox, row, user } = await renderAndOpenNoteRowRail();
      expectRailOpenWithSelection(row, checkbox);
      await closeRailWithEscape(user, row, checkbox);
      await expectCursorPaintCleared(row);
    });
  });
});
