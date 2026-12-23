import { describe, expect, test, vi } from "vitest";
import { waitFor, within } from "@testing-library/react";
import pickerSupport from "./showcase-note-picker.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const { openPicker, setupTest } = pickerSupport;

describe("showcase note picker table header", () => {
  test("the header checkbox selects and clears the visible window", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker(),
        selectAll = within(dialog).getByRole<HTMLInputElement>("checkbox", {
          name: "Select all visible notes",
        });

      await user.click(selectAll);

      expect(selectAll).toBeChecked();

      for (const box of boxes) {
        expect(box).toBeChecked();
      }

      await user.click(selectAll);

      expect(selectAll).not.toBeChecked();

      for (const box of boxes) {
        expect(box).not.toBeChecked();
      }
    });
  });

  test("a partial pick leaves the header checkbox indeterminate", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker(),
        selectAll = within(dialog).getByRole<HTMLInputElement>("checkbox", {
          name: "Select all visible notes",
        });

      await user.click(boxes[0]);

      await waitFor(() => {
        expect(selectAll.indeterminate).toBe(true);
      });

      expect(selectAll).not.toBeChecked();
    });
  });
});
