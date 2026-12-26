import { type JSX, useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import SelectField from "../../src/components/select-field";
import userEvent from "@testing-library/user-event";

const options = [
    { label: "Start of collection", value: "start" },
    { label: "End of collection", value: "end" },
  ],
  Harness = function Harness({
    onChange = (): void => undefined,
  }: HarnessProperties): JSX.Element {
    const [value, setValue] = useState<string | number>("start");

    return (
      <SelectField
        ariaLabel="Position in collection"
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
        options={options}
        value={value}
      />
    );
  },
  field = function field(): HTMLElement {
    return screen.getByRole("combobox", { name: "Position in collection" });
  },
  openPositionList = async function openPositionList(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    await user.click(field());
    return screen.findByRole("listbox", {
      name: "Position in collection options",
    });
  },
  renderWatchedHarness = function renderWatchedHarness(
    onChange: (value: string | number) => unknown,
  ): void {
    render(
      <Harness
        onChange={(value: string | number) => {
          onChange(value);
        }}
      />,
    );
  },
  expectClosedPositionList = function expectClosedPositionList(): void {
    expect(
      screen.queryByRole("listbox", {
        name: "Position in collection options",
      }),
    ).toBeNull();
  },
  noKeyWarningScenario = async function noKeyWarningScenario(): Promise<void> {
    const consoleError = vi.spyOn(console, "error"),
      user = userEvent.setup();

    render(<Harness />);
    await openPositionList(user);

    expect(consoleError).not.toHaveBeenCalled();
  },
  openListScenario = async function openListScenario(): Promise<void> {
    const user = userEvent.setup();
    render(<Harness />);

    expect(field()).toHaveValue("Start of collection");

    {
      const listbox = await openPositionList(user),
        rows = within(listbox).getAllByRole("option");

      expect(listbox).toHaveClass("tags-filter-dropdown");
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveClass("tags-filter-option");
    }
  },
  focusScenario = async function focusScenario(): Promise<void> {
    const user = userEvent.setup();
    render(<Harness />);

    await user.tab();

    expect(field()).toHaveFocus();

    expectClosedPositionList();

    await user.keyboard("{Enter}");

    await expect(
      screen.findByRole("listbox", {
        name: "Position in collection options",
      }),
    ).resolves.toBeInTheDocument();
  },
  chooseOptionScenario = async function chooseOptionScenario(): Promise<void> {
    const user = userEvent.setup(),
      onChange = vi.fn();
    renderWatchedHarness(onChange);

    await user.click(field());
    await user.click(
      await screen.findByRole("option", { name: "End of collection" }),
    );

    expect(onChange).toHaveBeenCalledWith("end");
    expect(field()).toHaveValue("End of collection");
  },
  arrowsScenario = async function arrowsScenario(): Promise<void> {
    const user = userEvent.setup(),
      onChange = vi.fn();
    renderWatchedHarness(onChange);

    await user.click(field());
    await user.keyboard("{ArrowDown}{Enter}");

    expect(onChange).toHaveBeenCalledWith("end");
  },
  typedValueScenario = async function typedValueScenario(): Promise<void> {
    const user = userEvent.setup(),
      onChange = vi.fn();
    renderWatchedHarness(onChange);

    await user.click(field());
    await user.clear(field());
    await user.type(field(), "middle{Enter}");

    expect(onChange).not.toHaveBeenCalled();

    await user.tab();

    expect(field()).toHaveValue("Start of collection");
  },
  registerOpenTests = function registerOpenTests(): void {
    test("opening the option list logs no React key warning", async () => {
      expect.hasAssertions();

      await noKeyWarningScenario();
    });

    test("shows the current choice and opens the tag-style option list", async () => {
      expect.hasAssertions();

      await openListScenario();
    });

    test("focusing the field does not open the list", async () => {
      expect.hasAssertions();

      await focusScenario();
    });
  },
  registerChoiceTests = function registerChoiceTests(): void {
    test("choosing a listed option commits its value", async () => {
      expect.hasAssertions();

      await chooseOptionScenario();
    });

    test("the arrows walk the list and Enter chooses", async () => {
      expect.hasAssertions();

      await arrowsScenario();
    });

    test("a typed value that is not listed is never committed", async () => {
      expect.hasAssertions();

      await typedValueScenario();
    });
  };

interface HarnessProperties {
  readonly onChange?: (value: string | number) => void;
}

describe("select field", () => {
  registerOpenTests();
  registerChoiceTests();
});
