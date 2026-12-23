import { describe, expect, test, vi } from "vitest";
import { waitFor, within } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import bulkOwnershipHarnessModule from "./notes-table-bulk-ownership-harness";
import runWithSetupModule from "../support/run-with-setup";

var { updateNotesOwned } = apiModule;

const ROW_HEIGHT = 43,
  {
    THIRD_NOTE_ID,
    applyUnownedToSelectedRows,
    expectNoLegacyOwnershipButtons,
    expectOwnedWriteResults,
    expectOwnershipActionOpensPanel,
    note,
    notesDatabase,
    selectAllRows,
    selectRows,
    setupOwnershipUser,
    setupTest,
  } = bulkOwnershipHarnessModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      reorderNotes: vi.fn(),
      updateNotesOwned: vi.fn(),
      updateNotesTags: vi.fn(),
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

describe("bulk ownership from the selection bar", () => {
  test("one Ownership… action opens a panel and writes only after Apply", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = setupOwnershipUser(),
        bar = await selectAllRows(user);

      expect(within(bar).getByText("3 selected")).toBeInTheDocument();

      expectNoLegacyOwnershipButtons(bar);

      await expectOwnershipActionOpensPanel(user, bar);

      await waitFor(() => {
        expect(updateNotesOwned).toHaveBeenCalledWith(
          1,
          [1, 2, THIRD_NOTE_ID],
          true,
        );
      });

      await expectOwnedWriteResults();
    });
  });

  test("unowned writes only the selected rows, in table order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesDatabase.notes = [
        note(1, "AAAA", true),
        note(2, "BBBB", true),
        note(THIRD_NOTE_ID, "CCCC", true),
      ];
      const user = setupOwnershipUser();

      await selectRows(user, ["AAAA", "CCCC"]);
      await applyUnownedToSelectedRows(user);

      await waitFor(() => {
        expect(updateNotesOwned).toHaveBeenCalledWith(
          1,
          [1, THIRD_NOTE_ID],
          false,
        );
      });

      expect(notesDatabase.notes.map((entry) => entry.owned)).toStrictEqual([
        false,
        true,
        false,
      ]);
    });
  });
});
