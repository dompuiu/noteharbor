import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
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
  } = bulkTagsKeyboardSupport;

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

vi.mock("../../src/lib/use-virtualizer", () => {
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
});

describe("bulk Tag editing from the selection bar", () => {
  test("clear all tags… asks first and then removes every tag on the selection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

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

  test("escape closes and restores focus, Tab stays inside the panel, and the keyboard stages and un-stages", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("a selection change closes the panel and discards its staged set", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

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
