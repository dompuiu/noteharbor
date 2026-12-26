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
    buildVirtualItems,
    expectNoLegacyOwnershipButtons,
    expectOwnedWriteResults,
    expectOwnershipActionOpensPanel,
    note,
    notesDatabase,
    selectAllRows,
    selectRows,
    setupOwnershipUser,
    setupTest,
  } = bulkOwnershipHarnessModule,
  runOwnershipActionWrites =
    async function runOwnershipActionWrites(): Promise<void> {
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
    },
  expectOwnershipFlags = function expectOwnershipFlags(): void {
    expect(notesDatabase.notes.map((entry) => entry.owned)).toStrictEqual([
      false,
      true,
      false,
    ]);
  },
  setAllNotesOwned = function setAllNotesOwned(): void {
    notesDatabase.notes = [
      note(1, "AAAA", true),
      note(2, "BBBB", true),
      note(THIRD_NOTE_ID, "CCCC", true),
    ];
  },
  runUnownedSelectedRows =
    async function runUnownedSelectedRows(): Promise<void> {
      setAllNotesOwned();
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

      expectOwnershipFlags();
    };

interface VirtualItemMock {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

interface VirtualizerMock {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => VirtualItemMock[];
  readonly measureElement: () => void;
  readonly scrollToIndex: () => void;
  readonly scrollToOffset: () => void;
}

interface VirtualizerModule {
  readonly default: (input: { readonly count: number }) => VirtualizerMock;
}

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

vi.mock("../../src/lib/use-virtualizer", (): VirtualizerModule => {
  const returnValue = {
    default: ({ count }: { readonly count: number }): VirtualizerMock => {
      const value = {
        getTotalSize: (): number => count * ROW_HEIGHT,
        getVirtualItems: (): VirtualItemMock[] => {
          const items = buildVirtualItems(count, ROW_HEIGHT);
          return items;
        },
        measureElement: (): void => undefined,
        scrollToIndex: (): void => undefined,
        scrollToOffset: (): void => undefined,
      };
      return value;
    },
  };
  return returnValue;
});

describe("bulk ownership selection action", () => {
  test("one Ownership… action opens a panel and writes only after Apply", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOwnershipActionWrites);
  });
});

describe("bulk ownership unowned rows", () => {
  test("unowned writes only the selected rows, in table order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runUnownedSelectedRows);
  });
});
