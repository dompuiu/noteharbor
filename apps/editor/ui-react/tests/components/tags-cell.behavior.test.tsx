import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import TagsCell from "../../src/components/tags-cell";
import runWithSetupModule from "../support/run-with-setup";

const CLOSE_TIMER_WAIT_MS = 200,
  tags = [
    { id: 1, name: "silver" },
    { id: 2, name: "proof" },
    { id: 3, name: "rare" },
  ],
  renderTagsCell = function renderTagsCell() {
    return render(
      <TagsCell
        onApplyFilter={vi.fn()}
        tagPlan={{ hiddenTags: tags.slice(1), visibleTags: tags.slice(0, 1) }}
        tags={tags}
      />,
    );
  },
  advance = function advance(ms: number) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  },
  popover = function popover() {
    return document.querySelector<HTMLElement>(".tag-popover");
  },
  moreButton = function moreButton() {
    return screen.getByRole("button", { name: "2 more tags" });
  },
  renderTagsAndMore = function renderTagsAndMore() {
    renderTagsCell();
    return moreButton();
  },
  togglePopoverTriggers = function togglePopoverTriggers(more: HTMLElement) {
    fireEvent.mouseEnter(more);
    fireEvent.mouseDown(more);
    fireEvent.click(more);
  },
  pressTab = function pressTab(element: HTMLElement) {
    element.focus();
    fireEvent.keyDown(element, { key: "Tab" });
  },
  mountAndUnmountPendingTimer = function mountAndUnmountPendingTimer() {
    const second = renderTagsCell(),
      secondMore = moreButton();

    fireEvent.focus(secondMore);
    fireEvent.mouseLeave(secondMore);

    expect(vi.getTimerCount()).toBe(1);

    second.unmount();
  },
  setupTest = function setupTest(): void {
    vi.useFakeTimers();
  };

describe("tags cell interactions", () => {
  test("click toggles the popover and cancels scheduled open and close", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTagsCell();
      const more = moreButton();

      togglePopoverTriggers(more);

      expect(document.querySelector(".tag-popover")).not.toBeNull();

      fireEvent.mouseLeave(more);
      fireEvent.mouseEnter(more);
      fireEvent.click(more);

      expect(document.querySelector(".tag-popover")).toBeNull();
    });
  });

  test("mouse re-enter on the popover cancels the close timer", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const more = renderTagsAndMore();

      fireEvent.focus(more);
      {
        const preview = popover()!;
        fireEvent.mouseEnter(preview);
        fireEvent.mouseLeave(more);
        fireEvent.mouseEnter(preview);
      }
      advance(CLOSE_TIMER_WAIT_MS);

      expect(document.querySelector(".tag-popover")).not.toBeNull();
    });
  });

  test("tab on an open trigger focuses the first popover button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTagsCell();
      const more = screen.getByRole("button", { name: "2 more tags" });

      fireEvent.focus(more);
      fireEvent.keyDown(more, { key: "Tab" });

      expect(screen.getByRole("button", { name: "proof" })).toHaveFocus();
    });
  });

  test("escape returns focus to the trigger", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTagsCell();
      const more = screen.getByRole("button", { name: "2 more tags" });

      fireEvent.focus(more);
      fireEvent.focus(popover()!);
      fireEvent.keyDown(screen.getByRole("button", { name: "proof" }), {
        key: "Escape",
      });

      expect(more).toHaveFocus();
    });
  });

  test("tab moves out of the last popover button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTagsCell();
      const more = moreButton();

      fireEvent.focus(more);
      {
        const first = screen.getByRole("button", { name: "proof" }),
          second = screen.getByRole("button", { name: "rare" });

        pressTab(first);

        expect(first).toHaveFocus();

        pressTab(second);
      }

      expect(more).toHaveFocus();
    });
  });

  test("shift+Tab at the first popover button focuses the trigger", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTagsCell();
      const more = screen.getByRole("button", { name: "2 more tags" });

      fireEvent.focus(more);
      {
        const first = screen.getByRole("button", { name: "proof" });
        first.focus();
        fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
      }

      expect(more).toHaveFocus();
    });
  });

  test("closes when the trigger disappears under an open popover", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = renderTagsCell();
      fireEvent.focus(screen.getByRole("button", { name: "2 more tags" }));

      expect(document.querySelector(".tag-popover")).not.toBeNull();

      rerender(
        <TagsCell
          onApplyFilter={vi.fn()}
          tagPlan={{ hiddenTags: [], visibleTags: tags }}
          tags={tags}
        />,
      );
      act(() => {
        dispatchEvent(new Event("resize"));
      });

      expect(document.querySelector(".tag-popover")).toBeNull();
    });
  });

  test("clears pending timers on unmount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const first = renderTagsCell(),
        more = moreButton();
      fireEvent.mouseEnter(more);

      expect(vi.getTimerCount()).toBe(1);

      first.unmount();

      expect(vi.getTimerCount()).toBe(0);

      mountAndUnmountPendingTimer();

      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
