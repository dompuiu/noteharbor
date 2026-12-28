/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var -- Scenario suites keep fixture setup and assertions together; scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";
import tagsFieldModule from "../src/components/tags-field";

const { HighlightMatch, TagsField } = tagsFieldModule,
  { flushStagedWrites } = solidHarness,
  BOTTOM_OFFSET = 4,
  PREFIX_MATCH_COUNT = 3,
  TOP_OFFSET = 34,
  renderField = function renderField(
    properties: {
      readonly onChange?: (value: readonly string[]) => void;
      readonly value?: readonly string[];
      readonly vocabulary?: readonly string[];
    } = {},
  ): void {
    render(() => {
      const result = (
        <TagsField
          onChange={properties.onChange ?? vi.fn<() => void>()}
          value={properties.value ?? ["alpha", "beta"]}
          vocabulary={properties.vocabulary}
        />
      );
      return result;
    });
    flushStagedWrites();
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
  test("keeps the matched and unmatched text in one flow", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = <HighlightMatch text="orange tint" query="ang" />;
      return result;
    });
    flushStagedWrites();
    const label = requireSpan(container.firstElementChild);

    expect(container.childElementCount).toBe(1);
    expect(label).toBeInstanceOf(HTMLSpanElement);
    expect(label).toHaveTextContent("orange tint");
    expect(label.querySelector("span")).toHaveTextContent("ang");
  });

  test("returns plain text when the query is empty or does not match", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = <HighlightMatch text="silver" query="" />;
      return result;
    });
    flushStagedWrites();

    expect(container.textContent).toBe("silver");
    expect(container.querySelector(":scope span span")).toBeNull();
  });
});

describe("tags field chips", () => {
  test("chips reuse the table filter chip and remove affordances", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = (
        <TagsField onChange={vi.fn<() => void>()} value={["alpha", "beta"]} />
      );
      return result;
    });

    expect(container.querySelectorAll(".table-filter-chip")).toHaveLength(2);
    expect(
      container.querySelectorAll(".table-filter-chip-remove"),
    ).toHaveLength(2);

    const cross = screen.getByRole("button", { name: "Remove alpha" });

    expect(cross).toHaveClass("table-filter-chip-remove");
    expect(cross.querySelector("svg")).not.toBeNull();
  });

  test("the tag value is not an in-place editor", () => {
    expect.hasAssertions();

    renderField();

    expect(screen.queryByRole("button", { name: "alpha" })).toBeNull();
    expect(screen.getByText("alpha")).not.toBeInstanceOf(HTMLButtonElement);
    expect(screen.getByText("alpha")).toHaveClass("table-filter-chip-value");
  });

  test("a chip cross removes exactly that tag", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(tags: readonly string[]) => void>();
    renderField({ onChange });
    fireEvent.click(screen.getByRole("button", { name: "Remove alpha" }));
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith(["beta"]);
  });

  test("clear all reuses the table filter's clear affordance", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(tags: readonly string[]) => void>();
    renderField({ onChange });
    const clear = screen.getByRole("button", { name: "Clear all tags" });

    expect(clear).toHaveClass("table-filter-clear-all");

    fireEvent.click(clear);
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith([]);
  });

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

  test("the chevron opens and closes the suggestion list in place", () => {
    expect.hasAssertions();

    renderField({ value: [], vocabulary: ["alpha", "gamma"] });
    const toggle = screen.getByRole("button", {
      name: "Show tag suggestions",
    });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();

    fireEvent.click(toggle);
    flushStagedWrites();

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  });
});

describe("tags field labels", () => {
  test("shows the label with tag count and connects it to the input", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <TagsField
          inputProps={{ id: "tag-input" }}
          label="Tags"
          maxTags={3}
          onChange={vi.fn<() => void>()}
          value={["alpha", "beta"]}
        />
      );
      return result;
    });
    flushStagedWrites();

    expect(screen.getByText("Tags · 2/3")).toHaveAttribute("for", "tag-input");
  });

  test("shows the plain label with no tags and hides an empty label", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <TagsField
          label="Tags"
          maxTags={3}
          onChange={vi.fn<() => void>()}
          value={[]}
        />
      );
      return result;
    });
    flushStagedWrites();

    expect(screen.getByText("Tags")).toBeInTheDocument();

    render(() => {
      const result = (
        <TagsField label="" onChange={vi.fn<() => void>()} value={[]} />
      );
      return result;
    });
    flushStagedWrites();

    const labels = screen.queryAllByText("Tags");

    expect(labels).toHaveLength(1);
  });
});

describe("tags field blur and paste boundaries", () => {
  test("keeps suggestions open for a blur into the dropdown and closes outside", () => {
    expect.hasAssertions();

    renderField({ value: [], vocabulary: ["gamma"] });
    const input = screen.getByRole("combobox"),
      toggle = screen.getByRole("button", { name: "Show tag suggestions" });

    expect(fireEvent.mouseDown(toggle)).toBe(false);

    fireEvent.click(toggle);
    flushStagedWrites();
    const option = screen.getByRole("option", { name: "gamma" });

    fireEvent.blur(input, { relatedTarget: option });
    flushStagedWrites();

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();

    fireEvent.blur(input, { relatedTarget: document.body });
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  });

  test("ignores pasted text without a comma", () => {
    expect.hasAssertions();

    const onChange = vi.fn<() => void>();
    renderField({ onChange, value: [] });
    const input = screen.getByRole("combobox"),
      pasteEvent = new Event("paste", {
        bubbles: true,
        cancelable: true,
      });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        getData: (): string => "plain",
      },
    });
    input.dispatchEvent(pasteEvent);
    flushStagedWrites();

    expect(pasteEvent.defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  test("ranks prefix matches before contains matches", () => {
    expect.hasAssertions();

    renderField({ value: [], vocabulary: ["alpha", "beta", "gamma"] });
    fireEvent.input(screen.getByRole("combobox"), {
      target: { value: "a" },
    });
    flushStagedWrites();

    const options = screen.getAllByRole("option");

    expect(
      options
        .slice(0, PREFIX_MATCH_COUNT)
        .map((option: LockedElement) => option.textContent),
    ).toStrictEqual(["alpha", "beta", "gamma"]);
  });
});

describe("tags field dropdown placement", () => {
  test("flips the suggestions above a field near the viewport bottom", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = (
        <TagsField
          onChange={vi.fn<() => void>()}
          value={[]}
          vocabulary={["gamma"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    const combo = requireElement(
      container.querySelector(".tags-filter-combobox"),
    );

    combo.getBoundingClientRect = (): DOMRect => {
      const result = {
        bottom: window.innerHeight - BOTTOM_OFFSET,
        height: 30,
        left: 40,
        right: 240,
        toJSON: (): Record<string, never> => ({}),
        top: window.innerHeight - TOP_OFFSET,
        width: 200,
        x: 40,
        y: window.innerHeight - TOP_OFFSET,
      };
      return result;
    };
    fireEvent.click(
      screen.getByRole("button", { name: "Show tag suggestions" }),
    );
    flushStagedWrites();

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toHaveStyle({
      bottom: `${window.innerHeight - (window.innerHeight - TOP_OFFSET) + BOTTOM_OFFSET}px`,
    });
  });
});

describe("tags field keyboard picking", () => {
  test("picks the highlighted suggestion with Enter", () => {
    expect.hasAssertions();

    const onChange = vi.fn<() => void>();
    renderField({ onChange, value: [], vocabulary: ["gamma", "gold"] });
    const input = screen.getByRole("combobox");
    fireEvent.input(input, { target: { value: "g" } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "ArrowDown" });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith(["gamma"]);
  });
});

describe("tags field default label", () => {
  test("names the combobox Tags when no label is supplied", () => {
    expect.hasAssertions();

    render(() => <TagsField onChange={vi.fn<() => void>()} value={[]} />);
    flushStagedWrites();

    expect(screen.getByRole("combobox", { name: "Tags" })).toBeInTheDocument();
  });
});
