import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import tagsFieldModule from "../../src/components/tags-field";

var { HighlightMatch, TagsField } = tagsFieldModule;

const renderField = function renderField(
    properties: LockNode<Partial<ComponentProps<typeof TagsField>>> = {},
  ): ReturnType<typeof render> {
    return render(
      <TagsField
        onChange={vi.fn<() => void>()}
        value={["alpha", "beta"]}
        {...properties}
      />,
    );
  },
  setupTagsField = function setupTagsField(
    properties: LockNode<Partial<ComponentProps<typeof TagsField>>> = {},
  ): UserEvent {
    const user = userEvent.setup();
    renderField(properties);
    return user;
  },
  requireSpan = function requireSpan(
    element: LockedElement | null,
  ): HTMLSpanElement {
    if (!(element instanceof HTMLSpanElement)) {
      throw new TypeError("Expected the label span");
    }
    return element;
  },
  runHighlightFlow = function runHighlightFlow(): void {
    const { container } = render(
        <HighlightMatch text="orange tint" query="ang" />,
      ),
      label = requireSpan(container.firstElementChild);

    expect(container.childElementCount).toBe(1);
    expect(label).toBeInstanceOf(HTMLSpanElement);
    expect(label).toHaveTextContent("orange tint");
    expect(label.querySelector("span")).toHaveTextContent("ang");
  },
  expectSuggestionListOpen = function expectSuggestionListOpen(): void {
    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();
  },
  expectSuggestionListClosed = function expectSuggestionListClosed(): void {
    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  },
  runChipReuse = function runChipReuse(): void {
    const { container } = renderField();

    expect(container.querySelectorAll(".table-filter-chip")).toHaveLength(2);
    expect(
      container.querySelectorAll(".table-filter-chip-remove"),
    ).toHaveLength(2);

    {
      const cross = screen.getByRole("button", { name: "Remove alpha" });

      expect(cross).toHaveClass("table-filter-chip-remove");
      expect(cross.querySelector("svg")).not.toBeNull();
    }
  },
  runNotEditor = function runNotEditor(): void {
    renderField();

    expect(screen.queryByRole("button", { name: "alpha" })).toBeNull();
    expect(screen.getByText("alpha")).not.toBeInstanceOf(HTMLButtonElement);
    expect(screen.getByText("alpha")).toHaveClass("table-filter-chip-value");
  },
  runRemoveChip = async function runRemoveChip(): Promise<void> {
    const onChange = vi.fn<(tags: readonly string[]) => void>(),
      user = userEvent.setup();
    renderField({ onChange });

    await user.click(screen.getByRole("button", { name: "Remove alpha" }));

    expect(onChange).toHaveBeenCalledWith(["beta"]);
  },
  runClearAll = async function runClearAll(): Promise<void> {
    const onChange = vi.fn<(tags: readonly string[]) => void>(),
      user = userEvent.setup();
    renderField({ onChange });

    {
      const clear = screen.getByRole("button", { name: "Clear all tags" });

      expect(clear).toHaveClass("table-filter-clear-all");

      await user.click(clear);
    }

    expect(onChange).toHaveBeenCalledWith([]);
  },
  runSingleClearAll = function runSingleClearAll(): void {
    renderField({ value: ["alpha"] });

    expect(
      screen.getByRole("button", { name: "Clear all tags" }),
    ).toBeInTheDocument();
  },
  runChevronAlways = function runChevronAlways(): void {
    renderField();

    expect(
      screen.getByRole("button", { name: "Show tag suggestions" }),
    ).toBeInTheDocument();
  },
  runChevronToggle = async function runChevronToggle(): Promise<void> {
    const user = setupTagsField({ vocabulary: ["alpha", "gamma"] }),
      toggle = screen.getByRole("button", {
        name: "Show tag suggestions",
      });

    expect(toggle).toHaveAttribute("aria-expanded", "false");

    expectSuggestionListClosed();

    await user.click(toggle);

    expectSuggestionListOpen();

    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(toggle);

    expectSuggestionListClosed();
  };

// The suggestion rows are flex containers with a gap, so mixing text nodes
// Would space the unhighlighted halves away from the highlighted one.
describe("highlight match", () => {
  test("keeps the matched and unmatched text in one flow", () => {
    expect.hasAssertions();

    runHighlightFlow();
  });
});

// The note editor's tags must read as the same chips as the table filter's,
// So the two places never drift into separate visual languages. The filter
// Lets you edit a value in place; the note editor does not. The tag label is
// Text, and only the drawn cross removes it.
describe("tags field chips", () => {
  test("chips reuse the table filter chip and remove affordances", () => {
    expect.hasAssertions();

    runChipReuse();
  });

  test("the tag value is not an in-place editor", () => {
    expect.hasAssertions();

    runNotEditor();
  });

  test("a chip cross removes exactly that tag", async () => {
    expect.hasAssertions();

    await runRemoveChip();
  });
});

// Same affordance as the filter row, label and look included. The filter
// Shows Clear all as soon as one chip is present.
describe("tags field chip clearing", () => {
  test("clear all reuses the table filter's clear affordance", async () => {
    expect.hasAssertions();

    await runClearAll();
  });

  test("clear all is offered with a single tag", () => {
    expect.hasAssertions();

    runSingleClearAll();
  });
});

describe("tags field suggestions toggle", () => {
  test("the chevron is always offered", () => {
    expect.hasAssertions();

    runChevronAlways();
  });

  test("the chevron opens and closes the suggestion list in place", async () => {
    expect.hasAssertions();

    await runChevronToggle();
  });
});
