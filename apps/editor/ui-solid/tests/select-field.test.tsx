/* oxlint-disable eslint/max-lines-per-function -- Scenario test bodies keep setup and assertions together. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import SelectField from "../src/components/select-field";
import { createSignal } from "solid-js";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  options = [
    { label: "Start of collection", value: "start" },
    { label: "End of collection", value: "end" },
  ],
  renderWatchedHarness = function renderWatchedHarness(
    onChange: (value: string | number) => void,
  ): void {
    const Harness = function Harness(): JSX.Element {
      const [value, setValue] = createSignal<string | number>("start");
      return (
        <SelectField
          ariaLabel="Position in collection"
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
          options={options}
          value={value()}
        />
      );
    };
    render(() => <Harness />);
    flushStagedWrites();
  },
  field = function field(): HTMLElement {
    return screen.getByRole("combobox", { name: "Position in collection" });
  },
  press = function press(key: string): void {
    fireEvent.keyDown(field(), { key });
    flushStagedWrites();
  },
  openList = function openList(): HTMLElement {
    fireEvent.click(field());
    flushStagedWrites();
    return screen.getByRole("listbox", {
      name: "Position in collection options",
    });
  };

describe("select field", () => {
  test("shows the current choice and opens the tag-style option list", () => {
    expect.hasAssertions();

    renderWatchedHarness(vi.fn<() => void>());

    expect(field()).toHaveValue("Start of collection");

    const listbox = openList(),
      rows = within(listbox).getAllByRole("option");

    expect(listbox).toHaveClass("tags-filter-dropdown");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveClass("tags-filter-option");
  });

  test("focusing the field does not open the list", () => {
    expect.hasAssertions();

    renderWatchedHarness(vi.fn<() => void>());
    field().focus();
    fireEvent.focus(field());
    flushStagedWrites();

    expect(field()).toHaveFocus();
    expect(
      screen.queryByRole("listbox", {
        name: "Position in collection options",
      }),
    ).toBeNull();

    press("Enter");

    expect(
      screen.getByRole("listbox", {
        name: "Position in collection options",
      }),
    ).toBeInTheDocument();
  });

  test("choosing a listed option commits its value", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string | number) => void>();
    renderWatchedHarness(onChange);
    openList();
    fireEvent.click(screen.getByRole("option", { name: "End of collection" }));
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith("end");
    expect(field()).toHaveValue("End of collection");
  });

  test("the arrows walk the list and Enter chooses", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string | number) => void>();
    renderWatchedHarness(onChange);
    openList();
    press("ArrowDown");
    press("Enter");

    expect(onChange).toHaveBeenCalledWith("end");
  });

  test("a typed value that is not listed is never committed", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string | number) => void>();
    renderWatchedHarness(onChange);
    openList();
    fireEvent.input(field(), { target: { value: "middle" } });
    flushStagedWrites();
    press("Enter");

    expect(onChange).not.toHaveBeenCalled();

    press("Tab");

    expect(field()).toHaveValue("Start of collection");
  });
});
