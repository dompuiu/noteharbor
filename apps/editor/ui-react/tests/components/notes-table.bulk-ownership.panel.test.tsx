import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import bulkOwnershipHarnessModule from "./notes-table-bulk-ownership-harness";
import runWithSetupModule from "../support/run-with-setup";

var { updateNotesOwned } = apiModule;

const ROW_HEIGHT = 43,
  {
    applySingleOwnedAndExpectFailure,
    buildVirtualItems,
    expectOwnedRadioFocused,
    selectRows,
    setupOwnershipUser,
    setupTest,
  } = bulkOwnershipHarnessModule,
  runEscapeClosesPanel = async function runEscapeClosesPanel(): Promise<void> {
    const user = setupOwnershipUser();

    await selectRows(user, ["AAAA"]);
    await expectOwnedRadioFocused(user);

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Ownership" }),
    ).not.toBeInTheDocument();
    expect(updateNotesOwned).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Ownership…" })).toHaveFocus();
    });
  },
  expectOwnershipPanelClosed = function expectOwnershipPanelClosed(): void {
    expect(
      screen.queryByRole("dialog", { name: "Ownership" }),
    ).not.toBeInTheDocument();
    expect(updateNotesOwned).toHaveBeenCalledTimes(1);
  },
  runFailedWriteKeepsPanel =
    async function runFailedWriteKeepsPanel(): Promise<void> {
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

      expectOwnershipPanelClosed();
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

describe("bulk ownership panel escape", () => {
  test("escape closes the panel without writing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEscapeClosesPanel);
  });
});

describe("bulk ownership panel failed write", () => {
  test("a failed write keeps the panel and names the failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFailedWriteKeepsPanel);
  });
});
