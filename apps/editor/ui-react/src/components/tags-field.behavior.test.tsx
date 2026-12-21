import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import FakeResizeObserver from "../test/fake-resize-observer";
import { createRef } from "react";
import tagsFieldModule from "./tags-field";

var { HighlightMatch, TagsField } = tagsFieldModule;

const MEASURED_HEIGHT = 42,
  SEARCH_DEBOUNCE_MS = 250,
  registerTestHooks = function registerTestHooks(): void {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      vi.useRealTimers();
    });
  };

let submitAndExpectNotice = function submitAndExpectNotice(
    input: HTMLElement,
    value: string,
    matcher: RegExp,
  ) {
    fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByText(matcher)).toBeInTheDocument();
  },
  exerciseNoticeCases = function exerciseNoticeCases() {
    const input = screen.getByRole("combobox");
    submitAndExpectNotice(input, "toolong", /too long/);
    submitAndExpectNotice(input, "alpha", /already attached/);
    submitAndExpectNotice(input, "gamma", /Limit reached/);
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" });
  },
  exercisePasteAndCommas = function exercisePasteAndCommas(
    onChange: ReturnType<typeof vi.fn>,
  ) {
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
    onChange: ReturnType<typeof vi.fn>,
  ) {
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
  exerciseRetainedHighlight = function exerciseRetainedHighlight() {
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "g" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.mouseDown(document.body);

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();

    fireEvent.keyDown(input, { key: "Enter" });
  },
  setupHeightField = function setupHeightField() {
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const onHeightChange = vi.fn(),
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
  registerTestHooks();

  test("returns plain text when the query is empty or does not match", () => {
    expect.hasAssertions();

    const { container, rerender } = render(
      <HighlightMatch text="silver" query="" />,
    );

    expect(container.textContent).toBe("silver");

    rerender(<HighlightMatch text="silver" query="gold" />);

    expect(container.textContent).toBe("silver");
    expect(container.querySelector("span span")).toBeNull();
  });
});

describe("tags field behaviors", () => {
  registerTestHooks();

  test("exposes focus, select, and add through its ref", () => {
    expect.hasAssertions();

    const onChange = vi.fn(),
      onCreate = vi.fn(),
      ref = createRef<{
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
        ref={ref}
        value={[]}
      />,
    );

    ref.current?.focus();
    ref.current?.select();

    expect(select).toHaveBeenCalled();

    act(() => ref.current?.add("gamma, delta"));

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
    const onSearch = vi.fn();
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

    const onChange = vi.fn();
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

    const onChange = vi.fn();
    render(<TagsField onChange={onChange} value={["alpha"]} />);
    exercisePasteAndCommas(onChange);

    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  test("opens suggestions on ArrowDown and picks or creates tags", () => {
    expect.hasAssertions();

    const onChange = vi.fn(),
      onCreate = vi.fn();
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

    const onChange = vi.fn();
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

    const onArrowDown = vi.fn();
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
