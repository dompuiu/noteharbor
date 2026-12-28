/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Tags field behavior helper drives reusable keyboard, paste, and notice scenarios. */
import { type Mock, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import FakeResizeObserver from "./fake-resize-observer";
import type { TagsFieldHandle } from "../../src/components/tags-field-controller";
import domTypeGuards from "../../src/lib/dom-guards";
import solidHarness from "./solid-harness";
import tagsFieldModule from "../../src/components/tags-field";

const { TagsField } = tagsFieldModule,
  { flushStagedWrites } = solidHarness,
  MEASURED_HEIGHT = 42,
  SEARCH_DEBOUNCE_MS = 250,
  BLANK_INPUT_WIDTH = 3,
  noop = (): void => undefined,
  fireInput = function fireInput(input: HTMLElement, value: string): void {
    const element = domTypeGuards.requireHTMLInputElement(input);
    element.value = value;
    fireEvent.input(element, { target: { value } });
    flushStagedWrites();
  },
  fireEventKey = function fireEventKey(input: HTMLElement, key: string): void {
    fireEvent.keyDown(input, { key });
    flushStagedWrites();
  },
  submitAndExpectNotice = function submitAndExpectNotice(
    input: HTMLElement,
    value: string,
    matcher: Readonly<RegExp>,
  ): void {
    fireInput(input, value);
    fireEventKey(input, "Enter");
    flushStagedWrites();

    expect(screen.getByText(matcher)).toBeInTheDocument();
  },
  exerciseNoticeCases = function exerciseNoticeCases(): void {
    const input = screen.getByRole("combobox");
    fireEventKey(input, "x");
    submitAndExpectNotice(input, "toolong", /too long/);
    submitAndExpectNotice(input, "alpha", /already attached/);
    submitAndExpectNotice(input, "gamma", /Limit reached/);
    fireInput(input, " ".repeat(BLANK_INPUT_WIDTH));
    fireEventKey(input, "Enter");
  },
  exercisePasteAndCommas = function exercisePasteAndCommas(
    onChange: unknown,
  ): void {
    const input = screen.getByRole("combobox"),
      pasteEvent = new Event("paste", {
        bubbles: true,
        cancelable: true,
      });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        getData: (): string => "one, two",
      },
    });
    input.dispatchEvent(pasteEvent);
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith(["alpha", "one", "two"]);

    fireInput(input, "solo");
    fireEventKey(input, ",");

    expect(onChange).toHaveBeenLastCalledWith(["alpha", "solo"]);

    fireEventKey(input, "Backspace");
  },
  exerciseSuggestionPicks = function exerciseSuggestionPicks(
    onChange: unknown,
  ): void {
    const input = screen.getByRole("combobox");
    fireEventKey(input, "ArrowDown");

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();

    const gamma = screen.getByRole("option", { name: "gamma" });
    fireEvent.mouseEnter(gamma);
    fireEvent.click(gamma);
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith(["gamma"]);

    fireInput(input, "new");
    const createOption = screen.getByRole("option", { name: /Create/ });
    fireEvent.mouseEnter(createOption);
    flushStagedWrites();
    fireEvent.click(createOption);
    flushStagedWrites();
  },
  exerciseRetainedHighlight = function exerciseRetainedHighlight(): void {
    const input = screen.getByRole("combobox");
    fireInput(input, "g");
    fireEventKey(input, "ArrowDown");
    fireEvent.mouseDown(document.body);
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();

    fireEventKey(input, "Enter");
  },
  setupHeightField = function setupHeightField(): {
    box: Element;
    onHeightChange: Mock;
  } {
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const onHeightChange = vi.fn<() => void>(),
      { container } = render(() => {
        const result = (
          <TagsField
            onChange={noop}
            onHeightChange={onHeightChange}
            value={[]}
          />
        );
        return result;
      }),
      box = container.querySelector(".tags-filter-combobox");
    flushStagedWrites();
    if (!box) {
      throw new Error("missing combobox wrapper");
    }
    return { box, onHeightChange };
  },
  setupReferenceField = function setupReferenceField(): {
    handle: { value?: TagsFieldHandle };
    onChange: Mock;
    onCreate: Mock;
    select: Mock;
  } {
    const onChange = vi.fn<() => void>(),
      onCreate = vi.fn<() => void>(),
      handle: { value?: TagsFieldHandle } = {},
      select = vi.spyOn(HTMLInputElement.prototype, "select").mockReturnValue();
    render(() => {
      const result = (
        <TagsField
          onChange={onChange}
          onCreate={onCreate}
          onHandle={(current) => {
            handle.value = current;
          }}
          value={[]}
        />
      );
      return result;
    });
    flushStagedWrites();
    return { handle, onChange, onCreate, select };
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
    const { handle, onChange, onCreate, select } = setupReferenceField();

    handle.value?.focus();
    handle.value?.select();

    expect(select).toHaveBeenCalled();

    handle.value?.add("gamma, delta");
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith(["gamma", "delta"]);
    expect(onCreate).toHaveBeenCalledWith(["gamma", "delta"]);
  },
  runReportsHeight = function runReportsHeight(): void {
    const { box, onHeightChange } = setupHeightField();

    expect(onHeightChange).toHaveBeenCalledWith(0);

    Object.defineProperty(box, "offsetHeight", {
      configurable: true,
      value: MEASURED_HEIGHT,
    });
    FakeResizeObserver.instances[0]?.notify();

    expect(onHeightChange).toHaveBeenLastCalledWith(MEASURED_HEIGHT);
  },
  runDebouncesSearch = function runDebouncesSearch(): void {
    vi.useFakeTimers();
    const onSearch = vi.fn<() => void>();
    render(() => <TagsField onChange={noop} onSearch={onSearch} value={[]} />);
    flushStagedWrites();

    fireInput(screen.getByRole("combobox"), "  Silver  ");
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    flushStagedWrites();

    expect(onSearch).toHaveBeenCalledWith("Silver");
  },
  runNotices = function runNotices(): void {
    const onChange = vi.fn<() => void>();
    render(() => {
      const result = (
        <TagsField
          maxLength={6}
          maxTags={2}
          onChange={onChange}
          value={["alpha", "beta"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    exerciseNoticeCases();

    expect(onChange).not.toHaveBeenCalled();
  },
  runPasteAndCommas = function runPasteAndCommas(): void {
    const onChange = vi.fn<() => void>();
    render(() => <TagsField onChange={onChange} value={["alpha"]} />);
    flushStagedWrites();
    exercisePasteAndCommas(onChange);

    expect(onChange).toHaveBeenLastCalledWith([]);
  },
  runSuggestionPicks = function runSuggestionPicks(): void {
    const onChange = vi.fn<() => void>(),
      onCreate = vi.fn<() => void>();
    render(() => {
      const result = (
        <TagsField
          onChange={onChange}
          onCreate={onCreate}
          value={[]}
          vocabulary={["gamma"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    exerciseSuggestionPicks(onChange);

    expect(onChange).toHaveBeenLastCalledWith(["new"]);
    expect(onCreate).toHaveBeenCalledWith(["new"]);
  },
  runRetainedHighlight = function runRetainedHighlight(): void {
    const onChange = vi.fn<() => void>();
    render(() => {
      const result = (
        <TagsField
          onChange={onChange}
          value={[]}
          vocabulary={["gamma", "gold"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    exerciseRetainedHighlight();

    expect(onChange).toHaveBeenCalledWith(["gamma"]);
  },
  runEscapeDoubleClick = function runEscapeDoubleClick(): void {
    render(() => {
      const result = (
        <TagsField onChange={noop} value={[]} vocabulary={["gamma"]} />
      );
      return result;
    });
    flushStagedWrites();
    const input = screen.getByRole("combobox");

    fireInput(input, "g");

    expectTagListOpen();

    fireEventKey(input, "Escape");

    expectTagListClosed();

    fireEvent.dblClick(input);
    flushStagedWrites();

    expectTagListOpen();
  },
  runArrowDownParent = function runArrowDownParent(): void {
    const onArrowDown = vi.fn<() => void>();
    render(() => {
      const result = (
        <TagsField
          onChange={noop}
          onArrowDown={onArrowDown}
          value={[]}
          vocabulary={["gamma"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEventKey(screen.getByRole("combobox"), "ArrowDown");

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
