/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario suites keep fixture setup and assertions together; scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import SelectField, { type SelectOption } from "../src/components/select-field";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  BOTTOM_OFFSET = 4,
  TOP_OFFSET = 34,
  options = [
    { label: "Start of collection", value: "start" },
    { label: "End of collection", value: "end" },
  ],
  twoCategoryOptions = [
    { label: "Romania", value: "ro" },
    { label: "Moldavia", value: "md" },
  ],
  input = function input(): HTMLElement {
    return screen.getByRole("combobox", { name: "Position" });
  },
  categoryInput = function categoryInput(): HTMLElement {
    return screen.getByRole("combobox", { name: "Category" });
  },
  renderPositionField = function renderPositionField(): void {
    render(() => {
      const result = (
        <SelectField
          ariaLabel="Position"
          onChange={vi.fn<() => void>()}
          options={options}
          value="start"
        />
      );
      return result;
    });
    flushStagedWrites();
  },
  renderCategoryField = function renderCategoryField(
    onChange: (value: string | number) => void,
    optionList: readonly { readonly label: string; readonly value: string }[],
    onDeleteOption?: (option: SelectOption) => void,
  ): void {
    render(() => {
      const result = (
        <SelectField
          ariaLabel="Category"
          freeText
          onChange={onChange}
          onDeleteOption={onDeleteOption}
          options={[...optionList]}
          value="x"
        />
      );
      return result;
    });
    flushStagedWrites();
  },
  key = function key(element: HTMLElement, name: string): void {
    fireEvent.keyDown(element, { key: name });
    flushStagedWrites();
  },
  typeText = function typeText(element: HTMLElement, value: string): void {
    fireEvent.input(element, { target: { value } });
    flushStagedWrites();
  };

describe("select field behaviors", () => {
  test("the chevron toggles the list closed and open", () => {
    expect.hasAssertions();

    renderPositionField();
    const toggle = screen.getByRole("button", {
      name: "Show Position options",
    });

    fireEvent.click(toggle);
    flushStagedWrites();

    expect(
      screen.getByRole("listbox", { name: "Position options" }),
    ).toBeInTheDocument();

    fireEvent.click(toggle);
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();
  });

  test("outside press closes the list, and blur inside the list keeps it open", () => {
    expect.hasAssertions();

    renderPositionField();
    const fieldElement = input();
    fireEvent.click(fieldElement);
    flushStagedWrites();
    const option = screen.getByRole("option", { name: "End of collection" });
    option.focus();
    fireEvent.blur(fieldElement, { relatedTarget: option });
    flushStagedWrites();

    expect(
      screen.getByRole("listbox", { name: "Position options" }),
    ).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();

    fireEvent.click(fieldElement);
    flushStagedWrites();
    fireEvent.blur(fieldElement);
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();
  });

  test("free text accepts typed values and Escape closes without stopping propagation", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string | number) => void>();
    renderCategoryField(onChange, options);
    const fieldElement = categoryInput();
    typeText(fieldElement, "End of");

    expect(onChange).toHaveBeenCalledWith("End of");
    expect(
      screen.getByRole("listbox", { name: "Category options" }),
    ).toBeInTheDocument();

    const notCancelled = fireEvent.keyDown(fieldElement, { key: "Escape" });
    flushStagedWrites();

    expect(notCancelled).toBe(false);
    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();

    typeText(fieldElement, "no match");

    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  });

  test("free text keeps the draft value as the user types", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string | number) => void>();
    renderCategoryField(onChange, options);
    const fieldElement = categoryInput();
    typeText(fieldElement, "End of");

    expect(fieldElement).toHaveValue("End of");

    typeText(fieldElement, "no match");

    expect(fieldElement).toHaveValue("no match");
  });

  test("the Enter key chooses the only matching free-text option and leaves plain Enter for forms", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string | number) => void>();
    renderCategoryField(onChange, twoCategoryOptions);
    const fieldElement = categoryInput();
    fireEvent.click(fieldElement);
    flushStagedWrites();
    typeText(fieldElement, "Rom");
    key(fieldElement, "Enter");

    expect(onChange).toHaveBeenLastCalledWith("ro");

    typeText(fieldElement, "a");
    key(fieldElement, "Enter");

    expect(onChange).toHaveBeenLastCalledWith("a");

    fireEvent.click(fieldElement);
    flushStagedWrites();
    key(fieldElement, "Escape");

    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  });

  test("delete removes a highlighted free-text option", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string | number) => void>(),
      onDeleteOption = vi.fn<(option: SelectOption) => void>();
    renderCategoryField(onChange, options, onDeleteOption);
    const fieldElement = categoryInput();
    typeText(fieldElement, "of");
    key(fieldElement, "ArrowDown");
    key(fieldElement, "Delete");

    expect(onDeleteOption).toHaveBeenCalledWith(options[0]);
  });

  test("renders an option action wrapper and no-match copy", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <SelectField
          ariaLabel="Category"
          onChange={vi.fn<() => void>()}
          options={options}
          renderOptionAction={(option) => {
            const result = <button type="button">Delete {option.label}</button>;
            return result;
          }}
          value="start"
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEvent.click(categoryInput());
    flushStagedWrites();

    expect(
      screen.getByRole("button", { name: "Delete Start of collection" }),
    ).toBeInTheDocument();

    typeText(categoryInput(), "zzz");

    expect(screen.getByText("No matches.")).toBeInTheDocument();
  });
});

describe("select field extra interactions", () => {
  test("free text with no options stays closed", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <SelectField
          ariaLabel="Category"
          freeText
          onChange={vi.fn<() => void>()}
          options={[]}
          value="draft"
        />
      );
      return result;
    });
    flushStagedWrites();
    const fieldElement = screen.getByRole("combobox", { name: "Category" });
    fireEvent.click(fieldElement);
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  });

  test("non-free-text Escape stops propagation while free text does not", () => {
    expect.hasAssertions();

    const onOuterKeyDown = vi.fn<(event: LockedDOMKeyboardEvent) => void>();
    render(() => {
      const result = (
        <div
          onKeyDown={(event: LockedDOMKeyboardEvent): void => {
            onOuterKeyDown(event);
          }}
        >
          <SelectField
            ariaLabel="Position"
            onChange={vi.fn<() => void>()}
            options={options}
            value="start"
          />
        </div>
      );
      return result;
    });
    flushStagedWrites();
    const fieldElement = input();
    fireEvent.click(fieldElement);
    flushStagedWrites();
    fireEvent.keyDown(fieldElement, { key: "Escape" });
    flushStagedWrites();

    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();
    expect(onOuterKeyDown).not.toHaveBeenCalled();

    render(() => {
      const result = (
        <div
          onKeyDown={(event: LockedDOMKeyboardEvent): void => {
            onOuterKeyDown(event);
          }}
        >
          <SelectField
            ariaLabel="Category"
            freeText
            onChange={vi.fn<() => void>()}
            options={options}
            value="x"
          />
        </div>
      );
      return result;
    });
    flushStagedWrites();
    const category = categoryInput();
    fireEvent.click(category);
    flushStagedWrites();
    fireEvent.keyDown(category, { key: "Escape" });
    flushStagedWrites();

    expect(onOuterKeyDown).toHaveBeenCalledTimes(1);
  });

  test("arrowDown opens a closed list through the navigation callback", () => {
    expect.hasAssertions();

    renderPositionField();
    const fieldElement = input();
    fieldElement.focus();
    key(fieldElement, "ArrowDown");

    expect(
      screen.getByRole("listbox", { name: "Position options" }),
    ).toBeInTheDocument();
  });

  test("typed text matching an option highlights it", () => {
    expect.hasAssertions();

    renderPositionField();
    const fieldElement = input();
    fireEvent.click(fieldElement);
    flushStagedWrites();
    typeText(fieldElement, "End");
    key(fieldElement, "x");

    expect(
      screen.getByRole("option", { name: "End of collection" }),
    ).toHaveClass("is-highlighted");
  });

  test("supports wrapper classes and option hover and press events", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = (
        <SelectField
          ariaLabel="Position"
          onChange={vi.fn<() => void>()}
          options={options}
          value="start"
          wrapperClassName="custom-wrapper"
        />
      );
      return result;
    });
    flushStagedWrites();

    expect(container.querySelector(".select-wrap")).toHaveClass(
      "custom-wrapper",
    );

    const fieldElement = input();
    fireEvent.click(fieldElement);
    flushStagedWrites();
    const endOption = screen.getByRole("option", {
      name: "End of collection",
    });

    expect(fireEvent.mouseDown(endOption)).toBe(false);

    fireEvent.mouseEnter(endOption);
    flushStagedWrites();

    expect(endOption).toHaveClass("is-highlighted");

    const toggle = screen.getByRole("button", {
      name: "Show Position options",
    });

    expect(fireEvent.mouseDown(toggle)).toBe(false);
  });
});

describe("select field dropdown placement", () => {
  test("flips the options above a field near the viewport bottom", () => {
    expect.hasAssertions();

    renderPositionField();
    const wrapper = requireElement(document.querySelector(".select-wrap"));

    wrapper.getBoundingClientRect = (): DOMRect => {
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
    fireEvent.click(input());
    flushStagedWrites();

    expect(
      screen.getByRole("listbox", { name: "Position options" }),
    ).toHaveStyle({
      bottom: `${window.innerHeight - (window.innerHeight - TOP_OFFSET) + BOTTOM_OFFSET}px`,
    });
  });
});
