import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { TagsCell } from "./TagsCell";

const HOVER_OPEN_DELAY_MS = 300,
  HOVER_CLOSE_DELAY_MS = 150,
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
  popover = function popover() {
    return document.querySelector(".tag-popover");
  },
  advance = function advance(ms: number) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the +N tags chip", () => {
  test("hovering it opens the popover and leaving closes it", () => {
    expect.hasAssertions();

    renderTagsCell();

    const more = screen.getByRole("button", { name: "2 more tags" });

    fireEvent.mouseEnter(more);

    // The chip waits out the pointer before it commits to opening.
    expect(popover()).toBeNull();

    advance(HOVER_OPEN_DELAY_MS);

    expect(popover()).not.toBeNull();
    expect(screen.getByRole("button", { name: "proof" })).toBeInTheDocument();

    fireEvent.mouseLeave(more);
    advance(HOVER_CLOSE_DELAY_MS);

    expect(popover()).toBeNull();
  });

  test("keyboard focus opens it at once and blur closes it", () => {
    expect.hasAssertions();

    renderTagsCell();

    const more = screen.getByRole("button", { name: "2 more tags" });

    fireEvent.focus(more);

    expect(popover()).not.toBeNull();

    fireEvent.blur(more);
    advance(HOVER_CLOSE_DELAY_MS);

    expect(popover()).toBeNull();
  });

  test("a chip inside the popover applies a filter and closes it", () => {
    expect.hasAssertions();

    const onApplyFilter = vi.fn();
    render(
      <TagsCell
        onApplyFilter={onApplyFilter}
        tagPlan={{ hiddenTags: tags.slice(1), visibleTags: tags.slice(0, 1) }}
        tags={tags}
      />,
    );

    fireEvent.focus(screen.getByRole("button", { name: "2 more tags" }));
    fireEvent.click(screen.getByRole("button", { name: "rare" }));

    expect(onApplyFilter).toHaveBeenCalledWith("rare", { replace: false });
    expect(popover()).toBeNull();
  });
});
