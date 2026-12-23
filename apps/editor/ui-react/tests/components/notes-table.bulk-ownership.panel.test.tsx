import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import bulkOwnershipHarnessModule from "./notes-table-bulk-ownership-harness";
import runWithSetupModule from "../support/run-with-setup";

var { updateNotesOwned } = apiModule;

const ROW_HEIGHT = 43,
  {
    applySingleOwnedAndExpectFailure,
    expectOwnedRadioFocused,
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

describe("bulk ownership panel feedback", () => {
  test("escape closes the panel without writing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = setupOwnershipUser();

      await selectRows(user, ["AAAA"]);
      await expectOwnedRadioFocused(user);

      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("dialog", { name: "Ownership" }),
      ).not.toBeInTheDocument();
      expect(updateNotesOwned).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Ownership…" }),
        ).toHaveFocus();
      });
    });
  });

  test("a failed write keeps the panel and names the failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(updateNotesOwned).mockRejectedValueOnce(
        new Error("Ownership could not be saved."),
      );
      const user = setupOwnershipUser();

      await selectRows(user, ["AAAA"]);
      await applySingleOwnedAndExpectFailure(user);

      expect(screen.getByRole("dialog", { name: "Ownership" })).toHaveFocus();
      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toBeInTheDocument();

      // The failed write keeps the panel dismissible: Escape still reaches it.
      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("dialog", { name: "Ownership" }),
      ).not.toBeInTheDocument();
      expect(updateNotesOwned).toHaveBeenCalledTimes(1);
    });
  });
});
