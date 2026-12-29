/* oxlint-disable unicorn-js/consistent-arrow-return-style -- Ported showcase code and tests preserve the React layout; this rule records the port baseline. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "../support/solid-testing-library";
import ShowcaseLayoutControl from "../../src/components/showcase-layout-control";
import ShowcasePhotoSizeControl from "../../src/components/showcase-photo-size-control";

interface ControlCase {
  readonly Control:
    | typeof ShowcaseLayoutControl
    | typeof ShowcasePhotoSizeControl;
  readonly changedValue: string;
  readonly groupName: string;
  readonly name: string;
  readonly optionLabel: string;
  readonly value: string;
}

const cases: readonly ControlCase[] = [
    {
      Control: ShowcasePhotoSizeControl,
      changedValue: "large",
      groupName: "Photo size",
      name: "ShowcasePhotoSizeControl",
      optionLabel: "Large",
      value: "medium",
    },
    {
      Control: ShowcaseLayoutControl,
      changedValue: "rail",
      groupName: "Card layout",
      name: "ShowcaseLayoutControl",
      optionLabel: "Auction rail",
      value: "labels",
    },
  ],
  runControlCase = function runControlCase(controlCase: ControlCase): void {
    const { changedValue, Control, groupName, optionLabel, value } =
        controlCase,
      onChange = vi.fn<(value: string) => void>(),
      onArrowDown = vi.fn<() => void>();
    render(() => (
      <Control onChange={onChange} onArrowDown={onArrowDown} value={value} />
    ));
    {
      const group = screen.getByRole("group", { name: groupName });

      fireEvent.click(screen.getByRole("radio", { name: optionLabel }));

      expect(onChange).toHaveBeenCalledWith(changedValue);

      expect(fireEvent.keyDown(group, { key: "ArrowDown" })).toBe(false);
      expect(onArrowDown).toHaveBeenCalled();
      expect(fireEvent.keyDown(group, { key: "ArrowUp" })).toBe(false);
    }
  },
  registerControlCase = function registerControlCase(
    controlCase: ControlCase,
  ): void {
    test("changes on radio selection and handles ArrowDown and ArrowUp", () => {
      expect.hasAssertions();

      runControlCase(controlCase);
    });
  };

describe.each(cases)("$name", (controlCase: ControlCase) => {
  registerControlCase(controlCase);
});
