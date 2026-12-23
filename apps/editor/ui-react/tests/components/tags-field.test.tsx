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
        onChange={() => {}}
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
  };

describe("highlight match", () => {
  // Suggestion rows are flex containers with a gap, so returning the match as
  // Loose text nodes would space the unhighlighted halves away from the
  // Highlighted one ("or ange tint"). The whole label must stay one item.
  test("keeps the matched and unmatched text in one flow", () => {
    expect.hasAssertions();

    const { container } = render(
        <HighlightMatch text="orange tint" query="ang" />,
      ),
      label = requireSpan(container.firstElementChild);

    expect(container.childElementCount).toBe(1);
    expect(label).toBeInstanceOf(HTMLSpanElement);
    expect(label).toHaveTextContent("orange tint");
    expect(label.querySelector("span")).toHaveTextContent("ang");
  });
});

describe("tags field chips", () => {
  // The note editor's tags must read as the same chips as the table filter's,
  // So the two places never drift into separate visual languages.
  test("chips reuse the table filter chip and remove affordances", () => {
    expect.hasAssertions();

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
  });

  // The filter lets you edit a value in place. The note editor does not: the
  // Tag label is text, and only the drawn cross removes it.
  test("the tag value is not an in-place editor", () => {
    expect.hasAssertions();

    renderField();

    expect(screen.queryByRole("button", { name: "alpha" })).toBeNull();
    expect(screen.getByText("alpha")).not.toBeInstanceOf(HTMLButtonElement);
    expect(screen.getByText("alpha")).toHaveClass("table-filter-chip-value");
  });

  test("a chip cross removes exactly that tag", async () => {
    expect.hasAssertions();

    const onChange = vi.fn<(tags: readonly string[]) => void>(),
      user = userEvent.setup();
    renderField({ onChange });

    await user.click(screen.getByRole("button", { name: "Remove alpha" }));

    expect(onChange).toHaveBeenCalledWith(["beta"]);
  });

  // Same affordance as the filter row, label and look included.
  test("clear all reuses the table filter's clear affordance", async () => {
    expect.hasAssertions();

    const onChange = vi.fn<(tags: readonly string[]) => void>(),
      user = userEvent.setup();
    renderField({ onChange });

    {
      const clear = screen.getByRole("button", { name: "Clear all tags" });

      expect(clear).toHaveClass("table-filter-clear-all");

      await user.click(clear);
    }

    expect(onChange).toHaveBeenCalledWith([]);
  });

  // The filter shows Clear all as soon as one chip is present; the editor
  // Follows it instead of waiting for a second tag.
  test("clear all is offered with a single tag", () => {
    expect.hasAssertions();

    renderField({ value: ["alpha"] });

    expect(
      screen.getByRole("button", { name: "Clear all tags" }),
    ).toBeInTheDocument();
  });
});

describe("tags field suggestions toggle", () => {
  test("the chevron is always offered", () => {
    expect.hasAssertions();

    renderField();

    expect(
      screen.getByRole("button", { name: "Show tag suggestions" }),
    ).toBeInTheDocument();
  });

  test("the chevron opens and closes the suggestion list in place", async () => {
    expect.hasAssertions();

    const user = setupTagsField({ vocabulary: ["alpha", "gamma"] }),
      toggle = screen.getByRole("button", {
        name: "Show tag suggestions",
      });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();

    await user.click(toggle);

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(toggle);

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  });
});
