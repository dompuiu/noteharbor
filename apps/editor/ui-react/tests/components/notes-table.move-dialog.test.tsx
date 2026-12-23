import { describe, expect, test, vi } from "vitest";
import moveDialogHarness from "./notes-table.move-dialog.harness";
import moveDialogSupport from "./notes-table.move-dialog.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  {
    collections,
    expectBulkBarWithMoveAction,
    expectRowMenuMovePlacement,
    expectSingleRowMenuNoMove,
    renderTable,
    setupTest,
  } = moveDialogHarness,
  { expectSingleCollectionBulkBar, openRowMenu, selectNote } =
    moveDialogSupport;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      moveNotes: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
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

describe("moving notes from the table", () => {
  test("the bulk bar puts Move to… before Delete, and hides it with one collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      await expectBulkBarWithMoveAction(user);
      renderTable({ collectionList: [collections[0]] });
      await selectNote(user);
      expectSingleCollectionBulkBar();
    });
  });

  test("the row menu keeps Move to… above the rule that sets Delete apart", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      {
        const { unmount } = renderTable();

        {
          const menu = await openRowMenu(user, "AAAA");
          expectRowMenuMovePlacement(menu);
        }
        unmount();
      }

      renderTable({ collectionList: [collections[0]] });
      await expectSingleRowMenuNoMove(user);
    });
  });
});
