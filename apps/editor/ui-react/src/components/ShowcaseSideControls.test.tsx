import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { ShowcaseLayoutControl } from "./ShowcaseLayoutControl";
import { ShowcasePhotoSizeControl } from "./ShowcasePhotoSizeControl";

const cases = [
  {
    name: "ShowcasePhotoSizeControl",
    Control: ShowcasePhotoSizeControl,
    groupName: "Photo size",
    value: "medium",
    optionLabel: "Large",
    changedValue: "large",
  },
  {
    name: "ShowcaseLayoutControl",
    Control: ShowcaseLayoutControl,
    groupName: "Card layout",
    value: "labels",
    optionLabel: "Auction rail",
    changedValue: "rail",
  },
];

describe.each(cases)(
  "$name",
  ({ Control, groupName, value, optionLabel, changedValue }) => {
    test("changes on radio selection and handles ArrowDown and ArrowUp", () => {
      expect.hasAssertions();

      const onChange = vi.fn(),
        onArrowDown = vi.fn();
      render(
        <Control onChange={onChange} onArrowDown={onArrowDown} value={value} />,
      );
      {
        const group = screen.getByRole("group", { name: groupName });

        fireEvent.click(screen.getByRole("radio", { name: optionLabel }));

        expect(onChange).toHaveBeenCalledWith(changedValue);

        expect(fireEvent.keyDown(group, { key: "ArrowDown" })).toBe(false);
        expect(onArrowDown).toHaveBeenCalled();
        expect(fireEvent.keyDown(group, { key: "ArrowUp" })).toBe(false);
      }
    });
  },
);
