import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import TagsCell from "../../src/components/tags-cell";
import runWithSetupModule from "../support/run-with-setup";

const HOVER_OPEN_DELAY_MS = 300,
  HOVER_CLOSE_DELAY_MS = 150,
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
  popover = function popover(): Element | null {
    return document.querySelector(".tag-popover");
  },
  advance = function advance(ms: number): void {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  },
  moreTagsButton = function moreTagsButton(): HTMLElement {
    return screen.getByRole("button", { name: "2 more tags" });
  },
  enterMoreTags = function enterMoreTags(): HTMLElement {
    renderTagsCell();
    const more = moreTagsButton();
    fireEvent.mouseEnter(more);
    return more;
  },
  setupTest = function setupTest(): void {
    vi.useFakeTimers();
  },
  runHover = function runHover(): void {
    const more = enterMoreTags();

    // The chip waits out the pointer before it commits to opening.
    expect(popover()).toBeNull();

    advance(HOVER_OPEN_DELAY_MS);

    expect(popover()).not.toBeNull();
    expect(screen.getByRole("button", { name: "proof" })).toBeInTheDocument();

    fireEvent.mouseLeave(more);
    advance(HOVER_CLOSE_DELAY_MS);

    expect(popover()).toBeNull();
  },
  runFocus = function runFocus(): void {
    renderTagsCell();

    const more = screen.getByRole("button", { name: "2 more tags" });

    fireEvent.focus(more);

    expect(popover()).not.toBeNull();

    fireEvent.blur(more);
    advance(HOVER_CLOSE_DELAY_MS);

    expect(popover()).toBeNull();
  },
  runApplyFilter = function runApplyFilter(): void {
    const onApplyFilter = vi.fn<() => void>();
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
  };

describe("the +N tags chip", () => {
  test("hovering it opens the popover and leaving closes it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runHover);
  });

  test("keyboard focus opens it at once and blur closes it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFocus);
  });

  test("a chip inside the popover applies a filter and closes it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runApplyFilter);
  });
});
