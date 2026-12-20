import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { SelectField } from "./SelectField";

const options = [
  { label: "Start of collection", value: "start" },
  { label: "End of collection", value: "end" },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SelectField behaviors", () => {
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

    render(
      <SelectField
        ariaLabel="Position"
        onChange={() => {}}
        options={options}
        value="start"
      />,
    );
    const input = screen.getByRole("combobox", { name: "Position" });

    fireEvent.click(input);
    {
      const option = screen.getByRole("option", { name: "End of collection" });
      fireEvent.blur(input, { relatedTarget: option });
    }

    expect(
      screen.getByRole("listbox", { name: "Position options" }),
    ).toBeInTheDocument();

    fireEvent.mouseDown(document.body);

    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();

    fireEvent.click(input);
    fireEvent.blur(input);

    expect(
      screen.queryByRole("listbox", { name: "Position options" }),
    ).toBeNull();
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

      fireEvent.change(input, { target: { value: "End of" } });

      expect(onChange).toHaveBeenCalledWith("End of");
      expect(
        screen.getByRole("listbox", { name: "Category options" }),
      ).toBeInTheDocument();

      {
        const notCancelled = fireEvent.keyDown(input, { key: "Escape" });

        expect(notCancelled).toBe(false);
      }

      expect(
        screen.queryByRole("listbox", { name: "Category options" }),
      ).toBeNull();

      fireEvent.change(input, { target: { value: "no match" } });
    }

    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  });

  test("Enter chooses the only matching free-text option and leaves plain Enter for forms", () => {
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
    fireEvent.change(input, { target: { value: "Rom" } });
    fireEvent.keyDown(input, { key: "Enter" });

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
    fireEvent.change(input, { target: { value: "a" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenLastCalledWith("a");

    fireEvent.click(input);
    fireEvent.keyDown(input, { key: "Escape" });

    expect(
      screen.queryByRole("listbox", { name: "Category options" }),
    ).toBeNull();
  });

  test("Delete removes a highlighted free-text option", () => {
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
        renderOptionAction={(option) => (
          <button type="button">Delete {option.label}</button>
        )}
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
