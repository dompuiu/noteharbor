import { expect, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import bulkTagsSupport from "./notes-table.bulk-tags.support";
import domTypeGuards from "../../src/lib/dom-guards";

const { openTagsPanel, tagRow, updateNotesTags } = bulkTagsSupport,
  openClearAllTagConfirmation = async function openClearAllTagConfirmation(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<HTMLElement> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Clear all tags…",
      }),
    );
    return screen.findByRole("dialog", {
      name: "Remove all tags from 2 notes?",
    });
  },
  cancelClearAllAndReopen = async function cancelClearAllAndReopen(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    const confirm = await openClearAllTagConfirmation(user, panel);
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));

    expect(updateNotesTags).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();

    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Clear all tags…",
      }),
    );
  },
  expectClearAllPayloadAndToast =
    async function expectClearAllPayloadAndToast(): Promise<void> {
      const [[{ add, noteIds, remove }]] =
        vi.mocked(updateNotesTags).mock.calls;

      expect(noteIds).toStrictEqual([1, 2]);
      expect(add).toStrictEqual([]);
      expect(remove).toStrictEqual(["Hoard", "Silver"]);
      await expect(
        screen.findByText("Tags updated on 2 notes"),
      ).resolves.toBeInTheDocument();
    },
  expectSuggestionListDismissedFirst =
    async function expectSuggestionListDismissedFirst(
      user: UserEvent,
      panel: LockedHTMLElement,
    ): Promise<void> {
      await user.click(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Show tag suggestions",
        }),
      );

      await expect(
        screen.findByRole("listbox", { name: "Tag suggestions" }),
      ).resolves.toBeInTheDocument();

      await user.keyboard("{Escape}");
      // The first Escape belongs to the open list: the panel and its focus stay.

      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("combobox", {
          name: "Add a tag",
        }),
      ).toHaveFocus();
    },
  expectKeyboardStagesAndUnstagesTag =
    async function expectKeyboardStagesAndUnstagesTag(
      user: UserEvent,
      panel: LockedHTMLElement,
      input: LockedHTMLElement,
    ): Promise<void> {
      expect(input).toHaveFocus();
      // Type, move through the suggestions, stage with Enter, un-stage with
      // Backspace on the empty input.

      await user.type(domTypeGuards.requireElement(input), "Go");
      await user.keyboard("{ArrowDown}{Enter}");

      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText("Gold", {
          selector: ".table-filter-chip-value",
        }),
      ).toBeInTheDocument();

      await user.type(domTypeGuards.requireElement(input), "{Backspace}");

      expect(
        within(domTypeGuards.requireHTMLElement(panel)).queryByText("Gold", {
          selector: ".table-filter-chip-value",
        }),
      ).not.toBeInTheDocument();
      // Stage again so Apply is focusable, then prove focus wraps.

      await user.type(domTypeGuards.requireElement(input), "Gold");
      await user.keyboard("{Enter}");
    },
  expectFocusTrapsInsidePanel = function expectFocusTrapsInsidePanel(
    panel: LockedHTMLElement,
  ): void {
    const apply = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
      "button",
      {
        name: "Apply to 1 note",
      },
    );
    apply.focus();
    fireEvent.keyDown(apply, { key: "Tab" });
    {
      const close = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
        "button",
        { name: "Close" },
      );

      expect(close).toHaveFocus();

      fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    }

    expect(apply).toHaveFocus();
  },
  escapeAndExpectTagsPanelClosed =
    async function escapeAndExpectTagsPanelClosed(
      user: UserEvent,
    ): Promise<void> {
      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("dialog", { name: "Tags" }),
      ).not.toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Tags…" })).toHaveFocus();
      });
    },
  openPanelAndStageGold = async function openPanelAndStageGold(
    user: UserEvent,
  ): Promise<HTMLElement> {
    const panel = await openTagsPanel(user);
    await user.type(
      within(panel).getByRole("combobox", { name: "Add a tag" }),
      "Gold",
    );
    await user.keyboard("{Enter}");

    expect(
      within(panel).getByText("Gold", { selector: ".table-filter-chip-value" }),
    ).toBeInTheDocument();

    return panel;
  },
  expectFallbackTagsWithoutVocabulary =
    async function expectFallbackTagsWithoutVocabulary(
      panel: LockedHTMLElement,
    ): Promise<void> {
      await expect(
        within(domTypeGuards.requireHTMLElement(panel)).findByText(
          /Suggestions unavailable/,
        ),
      ).resolves.toBeInTheDocument();
      expect(tagRow(panel, "Hoard")).toHaveTextContent("1/1");
      expect(tagRow(panel, "Silver")).toHaveTextContent("1/1");
    },
  bulkTagsKeyboardSupport = {
    cancelClearAllAndReopen,
    escapeAndExpectTagsPanelClosed,
    expectClearAllPayloadAndToast,
    expectFallbackTagsWithoutVocabulary,
    expectFocusTrapsInsidePanel,
    expectKeyboardStagesAndUnstagesTag,
    expectSuggestionListDismissedFirst,
    openClearAllTagConfirmation,
    openPanelAndStageGold,
  };

export default bulkTagsKeyboardSupport;
