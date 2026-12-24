import { type Mock, expect, vi } from "vitest";
import { type RefObject, createRef } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import FakeResizeObserver from "../support/fake-resize-observer";
import domTypeGuards from "../../src/lib/dom-guards";
import tagsFieldModule from "../../src/components/tags-field";

var { TagsField } = tagsFieldModule;

interface TagsFieldHandle {
  add: (raw: string) => void;
  focus: () => void;
  select: () => void;
}

interface ReferenceFieldSetup {
  readonly onChange: Mock;
  readonly onCreate: Mock;
  readonly reference: RefObject<TagsFieldHandle | null>;
  readonly select: Mock;
}

const MEASURED_HEIGHT = 42,
  SEARCH_DEBOUNCE_MS = 250,
  BLANK_INPUT_WIDTH = 3,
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
    fireEvent.change(input, {
      target: { value: " ".repeat(BLANK_INPUT_WIDTH) },
    });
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
  },
  setupReferenceField = function setupReferenceField(): ReferenceFieldSetup {
    const onChange = vi.fn((): void => {}),
      onCreate = vi.fn((): void => {}),
      reference = createRef<TagsFieldHandle>(),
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
    return { onChange, onCreate, reference, select };
  },
  expectTagListOpen = function expectTagListOpen(): void {
    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();
  },
  expectTagListClosed = function expectTagListClosed(): void {
    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  },
  runReferenceMethods = function runReferenceMethods(): void {
    const { onChange, onCreate, reference, select } = setupReferenceField();

    reference.current?.focus();
    reference.current?.select();

    expect(select).toHaveBeenCalled();

    act(() => reference.current?.add("gamma, delta"));

    expect(onChange).toHaveBeenCalledWith(["gamma", "delta"]);
    expect(onCreate).toHaveBeenCalledWith(["gamma", "delta"]);
    expect(screen.getByRole("combobox")).toHaveFocus();
  },
  runReportsHeight = function runReportsHeight(): void {
    const { box, onHeightChange } = setupHeightField();

    expect(onHeightChange).toHaveBeenCalledWith(0);

    Object.defineProperty(box, "offsetHeight", {
      configurable: true,
      value: MEASURED_HEIGHT,
    });
    {
      const [observer] = FakeResizeObserver.instances;
      observer.notify();
    }

    expect(onHeightChange).toHaveBeenLastCalledWith(MEASURED_HEIGHT);
  },
  runDebouncesSearch = function runDebouncesSearch(): void {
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
  },
  runNotices = function runNotices(): void {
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
  },
  runPasteAndCommas = function runPasteAndCommas(): void {
    const onChange = vi.fn((): void => {});
    render(<TagsField onChange={onChange} value={["alpha"]} />);
    exercisePasteAndCommas(onChange);

    expect(onChange).toHaveBeenLastCalledWith([]);
  },
  runSuggestionPicks = function runSuggestionPicks(): void {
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
  },
  runRetainedHighlight = function runRetainedHighlight(): void {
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
  },
  runEscapeDoubleClick = function runEscapeDoubleClick(): void {
    render(<TagsField onChange={() => {}} value={[]} vocabulary={["gamma"]} />);
    const input = screen.getByRole("combobox");

    fireEvent.change(input, { target: { value: "g" } });

    expectTagListOpen();

    fireEvent.keyDown(input, { key: "Escape" });

    expectTagListClosed();

    fireEvent.doubleClick(input);

    expectTagListOpen();
  },
  runArrowDownParent = function runArrowDownParent(): void {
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
  },
  tagsFieldBehaviorSupport = {
    SEARCH_DEBOUNCE_MS,
    expectTagListClosed,
    expectTagListOpen,
    runArrowDownParent,
    runDebouncesSearch,
    runEscapeDoubleClick,
    runNotices,
    runPasteAndCommas,
    runReferenceMethods,
    runReportsHeight,
    runRetainedHighlight,
    runSuggestionPicks,
  };

export default tagsFieldBehaviorSupport;
