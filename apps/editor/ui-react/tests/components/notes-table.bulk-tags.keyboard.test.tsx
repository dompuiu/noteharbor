import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import VirtualizerTestSupport from "./notes-table.virtualizer-test-support";
import apiModule from "../../src/lib/api";
import bulkTagsKeyboardSupport from "./notes-table.bulk-tags.keyboard.support";
import bulkTagsSupport from "./notes-table.bulk-tags.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { getTags, updateNotesTags } = apiModule;

const ROW_HEIGHT = 43,
  { notesState, openTagsPanel, renderTable, selectRows, setupTest, tagNames } =
    bulkTagsSupport,
  {
    cancelClearAllAndReopen,
    escapeAndExpectTagsPanelClosed,
    expectClearAllPayloadAndToast,
    expectFallbackTagsWithoutVocabulary,
    expectFocusTrapsInsidePanel,
    expectKeyboardStagesAndUnstagesTag,
    expectSuggestionListDismissedFirst,
    openPanelAndStageGold,
  } = bulkTagsKeyboardSupport,
  { buildVirtualItems } = VirtualizerTestSupport,
  runClearAllTags = async function runClearAllTags(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await selectRows(user, ["AAAA", "BBBB"]);

    {
      const panel = await openTagsPanel(user);

      await cancelClearAllAndReopen(user, panel);
    }

    await user.click(
      await screen.findByRole("button", { name: "Remove all tags" }),
    );
    await waitFor(() => {
      expect(updateNotesTags).toHaveBeenCalledTimes(1);
    });
    await expectClearAllPayloadAndToast();
  },
  runKeyboardStaging = async function runKeyboardStaging(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await selectRows(user, ["AAAA"]);

    {
      const panel = await openTagsPanel(user),
        input = within(panel).getByRole("combobox", { name: "Add a tag" });

      await expectKeyboardStagesAndUnstagesTag(user, panel, input);
      expectFocusTrapsInsidePanel(panel);
    }

    await escapeAndExpectTagsPanelClosed(user);
  },
  runSelectionChangeDiscards =
    async function runSelectionChangeDiscards(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await selectRows(user, ["AAAA"]);

      let panel = await openPanelAndStageGold(user);

      await user.click(screen.getByRole("checkbox", { name: "Select BBBB" }));

      expect(
        screen.queryByRole("dialog", { name: "Tags" }),
      ).not.toBeInTheDocument();

      panel = await openTagsPanel(user);

      expect(
        within(panel).getByRole("button", { name: "Apply to 2 notes" }),
      ).toBeDisabled();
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

describe("bulk tags panel clear all", () => {
  test("clear all tags… asks first and then removes every tag on the selection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runClearAllTags);
  });
});

describe("bulk tags panel escape suggestions", () => {
  test("escape dismisses the suggestion list before the panel", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await selectRows(user, ["AAAA"]);

      {
        const panel = await openTagsPanel(user);

        await expectSuggestionListDismissedFirst(user, panel);
      }

      await escapeAndExpectTagsPanelClosed(user);
    });
  });
});

describe("bulk tags panel keyboard staging", () => {
  test("escape closes and restores focus, Tab stays inside the panel, and the keyboard stages and un-stages", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runKeyboardStaging);
  });
});

describe("bulk tags panel selection change", () => {
  test("a selection change closes the panel and discards its staged set", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSelectionChangeDiscards);
  });
});

describe("bulk tags panel failed vocabulary", () => {
  test("a failed vocabulary load still shows the selection's own tags", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getTags).mockRejectedValueOnce(new Error("offline"));
      renderTable();
      await selectRows(user, ["AAAA"]);

      {
        const panel = await openTagsPanel(user);

        await expectFallbackTagsWithoutVocabulary(panel);
      }

      expect(tagNames(notesState.notes[0])).toStrictEqual(["Hoard", "Silver"]);
    });
  });
});
