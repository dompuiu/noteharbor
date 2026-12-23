import { type Mock, describe, expect, test, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import FakeResizeObserver from "../support/fake-resize-observer";
import { createRef } from "react";
import domTypeGuards from "../../src/lib/dom-guards";
import tagsFieldModule from "../../src/components/tags-field";

var { HighlightMatch, TagsField } = tagsFieldModule;

const MEASURED_HEIGHT = 42,
  SEARCH_DEBOUNCE_MS = 250,
  submitAndExpectNotice = function submitAndExpectNotice(
    input: LockedHTMLElement,
    value: string,
    matcher: Readonly<RegExp>,
  ): void {
    fireEvent.change(domTypeGuards.requireElement(input), {
      target: { value },
    });
    fireEvent.keyDown(domTypeGuards.requireElement(input), { key: "Enter" });

    expect(screen.getByText(matcher)).toBeInTheDocument();
  },
  exerciseNoticeCases = function exerciseNoticeCases(): void {
    const input = screen.getByRole("combobox");
    submitAndExpectNotice(input, "toolong", /too long/);
    submitAndExpectNotice(input, "alpha", /already attached/);
    submitAndExpectNotice(input, "gamma", /Limit reached/);
    // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
    fireEvent.change(input, { target: { value: " ".repeat(3) } });
    fireEvent.keyDown(input, { key: "Enter" });
  },
  exercisePasteAndCommas = function exercisePasteAndCommas(
    onChange: unknown,
  ): void {
    const input = screen.getByRole("combobox");
    fireEvent.paste(input, {
      clipboardData: { getData: () => "one, two" },
    });

    expect(onChange).toHaveBeenCalledWith(["alpha", "one", "two"]);

    fireEvent.change(input, { target: { value: "solo" } });
    fireEvent.keyDown(input, { key: "," });

    expect(onChange).toHaveBeenLastCalledWith(["alpha", "solo"]);

    fireEvent.keyDown(input, { key: "Backspace" });
  },
  exerciseSuggestionPicks = function exerciseSuggestionPicks(
    onChange: unknown,
  ): void {
    const input = screen.getByRole("combobox");
    fireEvent.keyDown(input, { key: "ArrowDown" });

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByRole("option", { name: "gamma" }));
    fireEvent.click(screen.getByRole("option", { name: "gamma" }));

    expect(onChange).toHaveBeenCalledWith(["gamma"]);

    fireEvent.change(input, { target: { value: "new" } });
    fireEvent.click(screen.getByRole("option", { name: /Create/ }));
  },
  exerciseRetainedHighlight = function exerciseRetainedHighlight(): void {
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "g" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.mouseDown(document.body);

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();

    fireEvent.keyDown(input, { key: "Enter" });
  },
  setupHeightField = function setupHeightField(): {
    box: Element;
    onHeightChange: Mock;
  } {
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const onHeightChange = vi.fn((): void => {}),
      { container } = render(
        <TagsField
          onChange={() => {}}
          onHeightChange={onHeightChange}
          value={[]}
        />,
      ),
      box = container.querySelector(".tags-filter-combobox");
    if (!box) {
      throw new Error("missing combobox wrapper");
    }
    return { box, onHeightChange };
  };

describe("highlight match edge cases", () => {
  test("returns plain text when the query is empty or does not match", () => {
    expect.hasAssertions();

    const { container, rerender } = render(
      <HighlightMatch text="silver" query="" />,
    );

    expect(container.textContent).toBe("silver");

    rerender(<HighlightMatch text="silver" query="gold" />);

    expect(container.textContent).toBe("silver");
    expect(container.querySelector(":scope span span")).toBeNull();
  });
});

describe("tags field behaviors", () => {
  test("exposes focus, select, and add through its ref", () => {
    expect.hasAssertions();

    const onChange = vi.fn((): void => {}),
      onCreate = vi.fn((): void => {}),
      reference = createRef<{
        focus: () => void;
        select: () => void;
        add: (raw: string) => void;
      }>(),
      select = vi
        .spyOn(HTMLInputElement.prototype, "select")
        .mockImplementation(() => {});
    render(
      <TagsField
        onChange={onChange}
        onCreate={onCreate}
        ref={reference}
        value={[]}
      />,
    );

    reference.current?.focus();
    reference.current?.select();

    expect(select).toHaveBeenCalled();

    act(() => reference.current?.add("gamma, delta"));

    expect(onChange).toHaveBeenCalledWith(["gamma", "delta"]);
    expect(onCreate).toHaveBeenCalledWith(["gamma", "delta"]);
    expect(screen.getByRole("combobox")).toHaveFocus();
  });

  test("reports height on layout and observer updates", () => {
    expect.hasAssertions();

    const { box, onHeightChange } = setupHeightField();

    expect(onHeightChange).toHaveBeenCalledWith(0);

    Object.defineProperty(box, "offsetHeight", {
      configurable: true,
      value: MEASURED_HEIGHT,
    });
    {
      const observer = FakeResizeObserver.instances[0];
      observer.notify();
    }

    expect(onHeightChange).toHaveBeenLastCalledWith(MEASURED_HEIGHT);
  });

  test("debounces onSearch with the normalized draft", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const onSearch = vi.fn((): void => {});
    render(<TagsField onChange={() => {}} onSearch={onSearch} value={[]} />);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "  Silver  " },
    });
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });

    expect(onSearch).toHaveBeenCalledWith("Silver");
  });

  test("reports too-long, duplicate, and limit notices", () => {
    expect.hasAssertions();

    const onChange = vi.fn((): void => {});
    render(
      <TagsField
        maxLength={6}
        maxTags={2}
        onChange={onChange}
        value={["alpha", "beta"]}
      />,
    );
    exerciseNoticeCases();

    expect(onChange).not.toHaveBeenCalled();
  });

  test("handles paste with commas and comma/enter commits", () => {
    expect.hasAssertions();

    const onChange = vi.fn((): void => {});
    render(<TagsField onChange={onChange} value={["alpha"]} />);
    exercisePasteAndCommas(onChange);

    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  test("opens suggestions on ArrowDown and picks or creates tags", () => {
    expect.hasAssertions();

    const onChange = vi.fn((): void => {}),
      onCreate = vi.fn((): void => {});
    render(
      <TagsField
        onChange={onChange}
        onCreate={onCreate}
        value={[]}
        vocabulary={["gamma"]}
      />,
    );
    exerciseSuggestionPicks(onChange);

    expect(onChange).toHaveBeenLastCalledWith(["new"]);
    expect(onCreate).toHaveBeenCalledWith(["new"]);
  });

  test("handles Enter from a closed list with a retained highlight", () => {
    expect.hasAssertions();

    const onChange = vi.fn((): void => {});
    render(
      <TagsField
        onChange={onChange}
        value={[]}
        vocabulary={["gamma", "gold"]}
      />,
    );
    exerciseRetainedHighlight();

    expect(onChange).toHaveBeenCalledWith(["gamma"]);
  });

  test("closes on Escape and opens on double click", () => {
    expect.hasAssertions();

    render(<TagsField onChange={() => {}} value={[]} vocabulary={["gamma"]} />);
    const input = screen.getByRole("combobox");

    fireEvent.change(input, { target: { value: "g" } });

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Escape" });

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();

    fireEvent.doubleClick(input);

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();
  });

  test("hands ArrowDown to the parent when the list cannot open", () => {
    expect.hasAssertions();

    const onArrowDown = vi.fn((): void => {});
    render(
      <TagsField
        onChange={() => {}}
        onArrowDown={onArrowDown}
        value={[]}
        vocabulary={["gamma"]}
      />,
    );

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });

    expect(onArrowDown).toHaveBeenCalled();
  });
});
