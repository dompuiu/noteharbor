import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import TagsCell from "../../src/components/tags-cell";
import domTypeGuards from "../../src/lib/dom-guards";
import runWithSetupModule from "../support/run-with-setup";

const CLOSE_TIMER_WAIT_MS = 200,
  tags = [
    { id: 1, name: "silver" },
    { id: 2, name: "proof" },
    { id: 3, name: "rare" },
  ],
  renderTagsCell = function renderTagsCell(): ReturnType<typeof render> {
    return render(
      <TagsCell
        onApplyFilter={vi.fn<() => void>()}
        tagPlan={{ hiddenTags: tags.slice(1), visibleTags: tags.slice(0, 1) }}
        tags={tags}
      />,
    );
  },
  advance = function advance(ms: number): void {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  },
  popover = function popover(): HTMLElement | null {
    return document.querySelector<HTMLElement>(".tag-popover");
  },
  requirePopover = function requirePopover(): HTMLElement {
    const element = popover();
    if (!element) {
      throw new Error("missing tag popover");
    }
    return element;
  },
  moreButton = function moreButton(): HTMLElement {
    return screen.getByRole("button", { name: "2 more tags" });
  },
  renderTagsAndMore = function renderTagsAndMore(): HTMLElement {
    renderTagsCell();
    return moreButton();
  },
  togglePopoverTriggers = function togglePopoverTriggers(
    more: LockedHTMLElement,
  ): void {
    fireEvent.mouseEnter(domTypeGuards.requireElement(more));
    fireEvent.mouseDown(domTypeGuards.requireElement(more));
    fireEvent.click(domTypeGuards.requireElement(more));
  },
  pressTab = function pressTab(element: LockedHTMLElement): void {
    element.focus();
    fireEvent.keyDown(domTypeGuards.requireElement(element), { key: "Tab" });
  },
  mountAndUnmountPendingTimer = function mountAndUnmountPendingTimer(): void {
    const second = renderTagsCell(),
      secondMore = moreButton();

    fireEvent.focus(secondMore);
    fireEvent.mouseLeave(secondMore);

    expect(vi.getTimerCount()).toBe(1);

    second.unmount();
  },
  setupTest = function setupTest(): void {
    vi.useFakeTimers();
  },
  runClickToggles = function runClickToggles(): void {
    renderTagsCell();
    const more = moreButton();

    togglePopoverTriggers(more);

    expect(document.querySelector(".tag-popover")).not.toBeNull();

    fireEvent.mouseLeave(more);
    fireEvent.mouseEnter(more);
    fireEvent.click(more);

    expect(document.querySelector(".tag-popover")).toBeNull();
  },
  runMouseReenter = function runMouseReenter(): void {
    const more = renderTagsAndMore();

    fireEvent.focus(more);
    {
      const preview = requirePopover();
      fireEvent.mouseEnter(preview);
      fireEvent.mouseLeave(more);
      fireEvent.mouseEnter(preview);
    }
    advance(CLOSE_TIMER_WAIT_MS);

    expect(document.querySelector(".tag-popover")).not.toBeNull();
  },
  runTabOpen = function runTabOpen(): void {
    renderTagsCell();
    const more = screen.getByRole("button", { name: "2 more tags" });

    fireEvent.focus(more);
    fireEvent.keyDown(more, { key: "Tab" });

    expect(screen.getByRole("button", { name: "proof" })).toHaveFocus();
  },
  runEscape = function runEscape(): void {
    renderTagsCell();
    const more = screen.getByRole("button", { name: "2 more tags" });

    fireEvent.focus(more);
    fireEvent.focus(requirePopover());
    fireEvent.keyDown(screen.getByRole("button", { name: "proof" }), {
      key: "Escape",
    });

    expect(more).toHaveFocus();
  },
  runTabLast = function runTabLast(): void {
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
  },
  runShiftTab = function runShiftTab(): void {
    renderTagsCell();
    const more = screen.getByRole("button", { name: "2 more tags" });

    fireEvent.focus(more);
    {
      const first = screen.getByRole("button", { name: "proof" });
      first.focus();
      fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    }

    expect(more).toHaveFocus();
  },
  runTriggerDisappears = function runTriggerDisappears(): void {
    const { rerender } = renderTagsCell();
    fireEvent.focus(screen.getByRole("button", { name: "2 more tags" }));

    expect(document.querySelector(".tag-popover")).not.toBeNull();

    rerender(
      <TagsCell
        onApplyFilter={vi.fn<() => void>()}
        tagPlan={{ hiddenTags: [], visibleTags: tags }}
        tags={tags}
      />,
    );
    act(() => {
      dispatchEvent(new Event("resize"));
    });

    expect(document.querySelector(".tag-popover")).toBeNull();
  },
  runClearsTimers = function runClearsTimers(): void {
    const first = renderTagsCell(),
      more = moreButton();
    fireEvent.mouseEnter(more);

    expect(vi.getTimerCount()).toBe(1);

    first.unmount();

    expect(vi.getTimerCount()).toBe(0);

    mountAndUnmountPendingTimer();

    expect(vi.getTimerCount()).toBe(0);
  };

describe("tags cell interactions", () => {
  test("click toggles the popover and cancels scheduled open and close", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runClickToggles);
  });

  test("mouse re-enter on the popover cancels the close timer", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMouseReenter);
  });

  test("tab on an open trigger focuses the first popover button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTabOpen);
  });
});

describe("tags cell keyboard interactions", () => {
  test("escape returns focus to the trigger", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEscape);
  });

  test("tab moves out of the last popover button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTabLast);
  });

  test("shift+Tab at the first popover button focuses the trigger", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runShiftTab);
  });
});

describe("tags cell lifecycle", () => {
  test("closes when the trigger disappears under an open popover", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTriggerDisappears);
  });

  test("clears pending timers on unmount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runClearsTimers);
  });
});
