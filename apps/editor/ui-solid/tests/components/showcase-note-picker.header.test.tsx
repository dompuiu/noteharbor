import { describe, expect, test, vi } from "vitest";
import { waitFor, within } from "../support/solid-testing-library";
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

const { openPicker, setupTest } = pickerSupport,
  expectBoxesChecked = function expectBoxesChecked(
    boxes: readonly LockedHTMLElement[],
    isChecked: boolean,
  ): void {
    for (const box of boxes) {
      if (isChecked) {
        expect(box).toBeChecked();
      } else {
        expect(box).not.toBeChecked();
      }
    }
  },
  selectAllScenario = async function selectAllScenario(): Promise<void> {
    const { boxes, dialog, user } = await openPicker(),
      selectAll = within(dialog).getByRole<HTMLInputElement>("checkbox", {
        name: "Select all visible notes",
      });

    await user.click(selectAll);

    expect(selectAll).toBeChecked();

    expectBoxesChecked(boxes, true);

    await user.click(selectAll);

    expect(selectAll).not.toBeChecked();

    expectBoxesChecked(boxes, false);
  },
  indeterminateScenario =
    async function indeterminateScenario(): Promise<void> {
      const { boxes, dialog, user } = await openPicker(),
        selectAll = within(dialog).getByRole<HTMLInputElement>("checkbox", {
          name: "Select all visible notes",
        });

      await user.click(boxes[0]);

      await waitFor(() => {
        expect(selectAll.indeterminate).toBe(true);
      });

      expect(selectAll).not.toBeChecked();
    };

describe("showcase note picker table header", () => {
  test("the header checkbox selects and clears the visible window", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, selectAllScenario);
  });

  test("a partial pick leaves the header checkbox indeterminate", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, indeterminateScenario);
  });
});
