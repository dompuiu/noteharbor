import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ShowcaseLayoutControl from "../../src/components/showcase-layout-control";
import ShowcasePhotoSizeControl from "../../src/components/showcase-photo-size-control";

const cases = [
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
