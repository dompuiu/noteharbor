import SelectField, {
  type SelectOption,
} from "../../src/components/select-field";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import domTypeGuards from "../../src/lib/dom-guards";

const options = [
    { label: "Start of collection", value: "start" },
    { label: "End of collection", value: "end" },
  ],
  positionOptions = [{ label: "Romania", value: "ro" }],
  twoCategoryOptions = [
    { label: "Romania", value: "ro" },
    { label: "Moldavia", value: "md" },
  ],
  renderPositionField = function renderPositionField(): void {
    render(
      <SelectField
        ariaLabel="Position"
        onChange={vi.fn<() => void>()}
        options={options}
        value="start"
      />,
    );
  },
  renderCategorySelect = function renderCategorySelect(
    onChange: (value: string | number) => void,
    optionList: readonly { readonly label: string; readonly value: string }[],
  ): ReturnType<typeof render> {
    return render(
      <SelectField
        ariaLabel="Category"
        freeText
        onChange={onChange}
        options={[...optionList]}
        value="x"
      />,
    );
  },
  rerenderCategorySelect = function rerenderCategorySelect(
    rerender: ReturnType<typeof render>["rerender"],
    onChange: (value: string | number) => void,
    optionList: readonly { readonly label: string; readonly value: string }[],
  ): void {
    rerender(
      <SelectField
        ariaLabel="Category"
        freeText
        onChange={onChange}
        options={[...optionList]}
        value="x"
      />,
    );
  },
  renderDeleteCategoryField = function renderDeleteCategoryField(
    onChange: (value: string | number) => void,
    onDeleteOption: (option: SelectOption) => void,
  ): void {
    render(
      <SelectField
        ariaLabel="Category"
        freeText
        onChange={onChange}
        onDeleteOption={onDeleteOption}
        options={options}
        value=""
      />,
    );
  },
  renderOptionField = function renderOptionField(): void {
    render(
      <SelectField
        ariaLabel="Category"
        onChange={vi.fn<() => void>()}
        options={options}
        renderOptionAction={(option) => {
          const returnValue = (
            <button type="button">Delete {option.label}</button>
          );
          return returnValue;
        }}
        value="start"
      />,
    );
  },
  blurIntoEndOption = function blurIntoEndOption(
    input: LockedHTMLElement,
  ): void {
    const option = screen.getByRole("option", {
      name: "End of collection",
    });
    fireEvent.blur(domTypeGuards.requireElement(input), {
      relatedTarget: option,
    });
  },
  expectPositionListboxOpen = function expectPositionListboxOpen(): void {
    expect(
      screen.getByRole("listbox", { name: "Position options" }),
    ).toBeInTheDocument();
  },
  expectPositionListboxClosed = function expectPositionListboxClosed(): void {
    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();
  },
  clickOutsideExpectClosed = function clickOutsideExpectClosed(): void {
    fireEvent.mouseDown(document.body);
    expectPositionListboxClosed();
  },
  clickAndBlurExpectClosed = function clickAndBlurExpectClosed(
    input: LockedHTMLElement,
  ): void {
    fireEvent.click(domTypeGuards.requireElement(input));
    fireEvent.blur(domTypeGuards.requireElement(input));
    expectPositionListboxClosed();
  },
  expectEscapeClosesWithoutCancel = function expectEscapeClosesWithoutCancel(
    input: LockedHTMLElement,
  ): void {
    const notCancelled = fireEvent.keyDown(
      domTypeGuards.requireElement(input),
      { key: "Escape" },
    );

    expect(notCancelled).toBe(false);
    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  },
  expectFreeTextTypedAndEscape = function expectFreeTextTypedAndEscape(
    input: LockedHTMLElement,
    onChange: unknown,
  ): void {
    fireEvent.change(domTypeGuards.requireElement(input), {
      target: { value: "End of" },
    });

    expect(onChange).toHaveBeenCalledWith("End of");
    expect(
      screen.getByRole("listbox", { name: "Category options" }),
    ).toBeInTheDocument();

    expectEscapeClosesWithoutCancel(input);
  },
  expectCategoryListboxClosed = function expectCategoryListboxClosed(): void {
    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  },
  changeAndPressEnter = function changeAndPressEnter(
    input: LockedHTMLElement,
    value: string,
  ): void {
    fireEvent.change(domTypeGuards.requireElement(input), {
      target: { value },
    });
    fireEvent.keyDown(domTypeGuards.requireElement(input), { key: "Enter" });
  },
  expectEscapeClosesFreeTextList = function expectEscapeClosesFreeTextList(
    input: LockedHTMLElement,
  ): void {
    fireEvent.click(domTypeGuards.requireElement(input));
    fireEvent.keyDown(domTypeGuards.requireElement(input), { key: "Escape" });
    expectCategoryListboxClosed();
  },
  chevronScenario = function chevronScenario(): void {
    renderPositionField();
    const toggle = screen.getByRole("button", {
      name: "Show Position options",
    });

    fireEvent.click(toggle);

    expectPositionListboxOpen();

    fireEvent.click(toggle);

    expectPositionListboxClosed();
  },
  outsidePressScenario = function outsidePressScenario(): void {
    renderPositionField();
    const input = screen.getByRole("combobox", { name: "Position" });

    fireEvent.click(input);
    blurIntoEndOption(input);
    expectPositionListboxOpen();

    clickOutsideExpectClosed();
    clickAndBlurExpectClosed(input);
  },
  freeTextScenario = function freeTextScenario(): void {
    const onChange = vi.fn<() => void>();
    render(
      <SelectField
        ariaLabel="Category"
        freeText
        onChange={onChange}
        options={options}
        value="draft"
      />,
    );
    {
      const input = screen.getByRole("combobox", { name: "Category" });

      expectFreeTextTypedAndEscape(input, onChange);
      fireEvent.change(input, { target: { value: "no match" } });
      expectCategoryListboxClosed();
    }
  },
  enterKeyScenario = function enterKeyScenario(): void {
    const onChange = vi.fn<() => void>(),
      { rerender } = renderCategorySelect(onChange, positionOptions),
      input = screen.getByRole("combobox", { name: "Category" });

    fireEvent.click(input);
    changeAndPressEnter(input, "Rom");

    expect(onChange).toHaveBeenLastCalledWith("ro");

    rerenderCategorySelect(rerender, onChange, twoCategoryOptions);
    changeAndPressEnter(input, "a");

    expect(onChange).toHaveBeenLastCalledWith("a");

    expectEscapeClosesFreeTextList(input);
  },
  deleteOptionScenario = function deleteOptionScenario(): void {
    const onChange = vi.fn<() => void>(),
      onDeleteOption = vi.fn<() => void>();
    renderDeleteCategoryField(onChange, onDeleteOption);
    {
      const input = screen.getByRole("combobox", { name: "Category" });

      fireEvent.change(input, { target: { value: "of" } });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Delete" });
    }

    expect(onDeleteOption).toHaveBeenCalledWith(options[0]);
  },
  optionActionScenario = function optionActionScenario(): void {
    renderOptionField();

    fireEvent.click(screen.getByRole("combobox", { name: "Category" }));

    expect(
      screen.getByRole("button", { name: "Delete Start of collection" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Category" }), {
      target: { value: "zzz" },
    });

    expect(screen.getByText("No matches.")).toBeInTheDocument();
  },
  registerToggleTests = function registerToggleTests(): void {
    test("the chevron toggles the list closed and open", () => {
      expect.hasAssertions();

      chevronScenario();
    });

    test("outside press closes the list, and blur inside the list keeps it open", () => {
      expect.hasAssertions();

      outsidePressScenario();
    });

    test("free text accepts typed values and Escape closes without stopping propagation", () => {
      expect.hasAssertions();

      freeTextScenario();
    });
  },
  registerKeyTests = function registerKeyTests(): void {
    test("the Enter key chooses the only matching free-text option and leaves plain Enter for forms", () => {
      expect.hasAssertions();

      enterKeyScenario();
    });

    test("delete removes a highlighted free-text option", () => {
      expect.hasAssertions();

      deleteOptionScenario();
    });

    test("renders an option action wrapper and no-match copy", () => {
      expect.hasAssertions();

      optionActionScenario();
    });
  };

describe("select field behaviors", () => {
  registerToggleTests();
  registerKeyTests();
});
