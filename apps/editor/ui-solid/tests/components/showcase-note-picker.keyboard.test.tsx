import { describe, expect, test, vi } from "vitest";
import pickerSupport from "./showcase-note-picker.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import { within } from "../support/solid-testing-library";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const {
    FALLBACK_PAGE_SIZE,
    focusPickerFilter,
    openEmbeddedPicker,
    openPicker,
    setupTest,
  } = pickerSupport,
  initialFocusScenario = async function initialFocusScenario(): Promise<void> {
    const { dialog } = await openPicker();

    expect(within(dialog).getByRole("searchbox")).toHaveFocus();
  },
  downUpScenario = async function downUpScenario(): Promise<void> {
    const { boxes, dialog, user } = await openPicker(),
      filter = focusPickerFilter(dialog);

    await user.keyboard("{ArrowDown}");

    expect(boxes[0]).toHaveFocus();

    await user.keyboard("{ArrowDown}");

    expect(boxes[1]).toHaveFocus();

    await user.keyboard("{ArrowUp}");

    expect(boxes[0]).toHaveFocus();

    await user.keyboard("{ArrowUp}");

    expect(filter).toHaveFocus();
  },
  jkScenario = async function jkScenario(): Promise<void> {
    const { boxes, dialog, user } = await openPicker();

    within(dialog).getByRole("searchbox").focus();
    await user.keyboard("{ArrowDown}j");

    expect(boxes[1]).toHaveFocus();

    await user.keyboard("k");

    expect(boxes[0]).toHaveFocus();
  },
  toggleScenario = async function toggleScenario(): Promise<void> {
    const { boxes, dialog, user } = await openPicker();

    within(dialog).getByRole("searchbox").focus();
    await user.keyboard("{ArrowDown}");

    await user.keyboard(" ");

    expect(boxes[0]).toBeChecked();

    await user.keyboard(" ");

    expect(boxes[0]).not.toBeChecked();

    await user.keyboard("{Enter}");

    expect(boxes[0]).toBeChecked();
  },
  homeEndScenario = async function homeEndScenario(): Promise<void> {
    const { boxes, dialog, user } = await openPicker();

    within(dialog).getByRole("searchbox").focus();
    await user.keyboard("{ArrowDown}");

    expect(boxes[0]).toHaveFocus();

    await user.keyboard("{End}");

    expect(boxes.at(-1)).toHaveFocus();

    await user.keyboard("{Home}");

    expect(boxes[0]).toHaveFocus();
  },
  pageScenario = async function pageScenario(): Promise<void> {
    const { boxes, dialog, user } = await openPicker();

    within(dialog).getByRole("searchbox").focus();
    await user.keyboard("{ArrowDown}");

    // `jsdom` has no layout, so the picker falls back to a five-row page.
    await user.keyboard("{PageDown}");

    expect(boxes[FALLBACK_PAGE_SIZE]).toHaveFocus();

    await user.keyboard("{PageUp}");

    expect(boxes[0]).toHaveFocus();
  },
  skipAttachedScenario = async function skipAttachedScenario(): Promise<void> {
    const { boxes, region, user } = await openEmbeddedPicker();

    focusPickerFilter(region);
    await user.keyboard("{ArrowDown}");

    expect(boxes[0]).toHaveFocus();

    await user.keyboard("{ArrowDown}");

    // The middle note is disabled ("Added"), so the cursor lands on the third.
    expect(boxes[1]).toBeDisabled();
    expect(boxes[2]).toHaveFocus();
  },
  registerFocusTests = function registerFocusTests(): void {
    test("opens with the filter focused", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, initialFocusScenario);
    });

    test("down from the filter lands on the first row and Up returns to it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, downUpScenario);
    });

    test("j/k walk the rows like the Table", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, jkScenario);
    });
  },
  registerToggleTests = function registerToggleTests(): void {
    test("space and Enter toggle the focused note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, toggleScenario);
    });

    test("the Home and End keys jump to the first and last rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, homeEndScenario);
    });

    test("page down and page up move by the visible page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pageScenario);
    });
  },
  registerEmbeddedTests = function registerEmbeddedTests(): void {
    test("skips rows that are already attached when walking", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, skipAttachedScenario);
    });
  };

describe("showcase note picker keyboard navigation", () => {
  registerFocusTests();
  registerToggleTests();
  registerEmbeddedTests();
});
