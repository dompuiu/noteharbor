import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import SelectField from "../../src/components/select-field";

const options = [
    { label: "Start of collection", value: "start" },
    { label: "End of collection", value: "end" },
  ],
  renderPositionField = function renderPositionField(): void {
    render(
      <SelectField
        ariaLabel="Position"
        onChange={() => {}}
        options={options}
        value="start"
      />,
    );
  },
  blurIntoEndOption = function blurIntoEndOption(input: HTMLElement): void {
    const option = screen.getByRole("option", {
      name: "End of collection",
    });
    fireEvent.blur(input, { relatedTarget: option });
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
    input: HTMLElement,
  ): void {
    fireEvent.click(input);
    fireEvent.blur(input);
    expectPositionListboxClosed();
  },
  expectFreeTextTypedAndEscape = function expectFreeTextTypedAndEscape(
    input: HTMLElement,
    onChange: ReturnType<typeof vi.fn>,
  ): void {
    fireEvent.change(input, { target: { value: "End of" } });

    expect(onChange).toHaveBeenCalledWith("End of");
    expect(
      screen.getByRole("listbox", { name: "Category options" }),
    ).toBeInTheDocument();

    const notCancelled = fireEvent.keyDown(input, { key: "Escape" });

    expect(notCancelled).toBe(false);
    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  },
  expectCategoryListboxClosed = function expectCategoryListboxClosed(): void {
    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  },
  changeAndPressEnter = function changeAndPressEnter(
    input: HTMLElement,
    value: string,
  ): void {
    fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key: "Enter" });
  },
  expectEscapeClosesFreeTextList = function expectEscapeClosesFreeTextList(
    input: HTMLElement,
  ): void {
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: "Escape" });
    expectCategoryListboxClosed();
  };

describe("select field behaviors", () => {
  test("the chevron toggles the list closed and open", () => {
    expect.hasAssertions();

    render(
      <SelectField
        ariaLabel="Position"
        onChange={() => {}}
        options={options}
        value="start"
      />,
    );
    const toggle = screen.getByRole("button", {
      name: "Show Position options",
    });

    fireEvent.click(toggle);

    expect(
      screen.getByRole("listbox", { name: "Position options" }),
    ).toBeInTheDocument();

    fireEvent.click(toggle);

    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();
  });

  test("outside press closes the list, and blur inside the list keeps it open", () => {
    expect.hasAssertions();

    renderPositionField();
    const input = screen.getByRole("combobox", { name: "Position" });

    fireEvent.click(input);
    blurIntoEndOption(input);
    expectPositionListboxOpen();

    clickOutsideExpectClosed();
    clickAndBlurExpectClosed(input);
  });

  test("free text accepts typed values and Escape closes without stopping propagation", () => {
    expect.hasAssertions();

    const onChange = vi.fn();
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
  });

  test("the Enter key chooses the only matching free-text option and leaves plain Enter for forms", () => {
    expect.hasAssertions();

    const onChange = vi.fn(),
      { rerender } = render(
        <SelectField
          ariaLabel="Category"
          freeText
          onChange={onChange}
          options={[{ label: "Romania", value: "ro" }]}
          value="x"
        />,
      ),
      input = screen.getByRole("combobox", { name: "Category" });

    fireEvent.click(input);
    changeAndPressEnter(input, "Rom");

    expect(onChange).toHaveBeenLastCalledWith("ro");

    rerender(
      <SelectField
        ariaLabel="Category"
        freeText
        onChange={onChange}
        options={[
          { label: "Romania", value: "ro" },
          { label: "Moldavia", value: "md" },
        ]}
        value="x"
      />,
    );
    changeAndPressEnter(input, "a");

    expect(onChange).toHaveBeenLastCalledWith("a");

    expectEscapeClosesFreeTextList(input);
  });

  test("delete removes a highlighted free-text option", () => {
    expect.hasAssertions();

    const onChange = vi.fn(),
      onDeleteOption = vi.fn();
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
    {
      const input = screen.getByRole("combobox", { name: "Category" });

      fireEvent.change(input, { target: { value: "of" } });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Delete" });
    }

    expect(onDeleteOption).toHaveBeenCalledWith(options[0]);
  });

  test("renders an option action wrapper and no-match copy", () => {
    expect.hasAssertions();

    render(
      <SelectField
        ariaLabel="Category"
        onChange={() => {}}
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
    fireEvent.click(screen.getByRole("combobox", { name: "Category" }));

    expect(
      screen.getByRole("button", { name: "Delete Start of collection" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Category" }), {
      target: { value: "zzz" },
    });

    expect(screen.getByText("No matches.")).toBeInTheDocument();
  });
});
