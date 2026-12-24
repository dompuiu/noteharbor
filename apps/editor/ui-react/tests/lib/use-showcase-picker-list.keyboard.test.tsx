import { type Mock, describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import showcasePickerListSupport from "./use-showcase-picker-list.support";

interface MockVirtualizer {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => never[];
  readonly scrollToIndex: Mock;
  readonly scrollToOffset: Mock;
}

interface MockVirtualizerModule {
  readonly default: () => MockVirtualizer;
}

const virtual = {
    scrollToIndex: vi.fn(),
    scrollToOffset: vi.fn(),
  },
  { keyEvent, makeRow, makeShell, rect, setup, setupTest } =
    showcasePickerListSupport,
  exerciseModifiedKeys = function exerciseModifiedKeys(): void {
    const { row, checkbox } = makeRow(),
      { result } = setup();
    row.append(checkbox);
    act(() => {
      result.current.handleListKeyDown(
        keyEvent("ArrowDown", { metaKey: true }),
      );
      result.current.handleListKeyDown(keyEvent("ArrowDown", { target: row }));
      result.current.handleListKeyDown(keyEvent("Enter", { target: checkbox }));
    });

    expect(row).not.toHaveFocus();
  },
  exerciseEmptyListKeys = function exerciseEmptyListKeys(): void {
    const empty = setup({ visible: [] }),
      { checkbox } = makeRow();

    act(() => {
      empty.result.current.handleListKeyDown(
        keyEvent("ArrowDown", { target: checkbox }),
      );
      empty.result.current.handleListKeyDown(
        keyEvent("PageDown", { target: checkbox }),
      );
    });

    expect(virtual.scrollToIndex).not.toHaveBeenCalled();
  },
  exerciseAllAddedFocus = function exerciseAllAddedFocus(): void {
    const { result, filterBarRef } = setup(),
      firstRow = makeRow(rect({ bottom: 160, top: 120 }));

    act(() => {
      result.current.registerRowElement(1, firstRow.row);
      result.current.focusFirstRow();
    });

    expect(firstRow.checkbox).toHaveFocus();

    act(() => {
      result.current.handleListKeyDown(
        keyEvent("ArrowUp", { target: firstRow.checkbox }),
      );
    });

    expect(filterBarRef.current.focus).toHaveBeenCalled();
  },
  exerciseEmptyAndAllAdded = function exerciseEmptyAndAllAdded(): void {
    exerciseEmptyListKeys();
    exerciseAllAddedFocus();
  },
  exerciseAddedRowsSkipped = function exerciseAddedRowsSkipped(): void {
    const added = setup({ addedIds: new Set([1, 2]) });
    {
      const { row, checkbox } = makeRow();

      act(() => {
        added.result.current.registerRowElement(1, row);
        added.result.current.handleListKeyDown(
          keyEvent("ArrowDown", { target: checkbox }),
        );
        added.result.current.handleListKeyDown(
          keyEvent("End", { target: checkbox }),
        );
      });
    }

    expect(virtual.scrollToIndex).not.toHaveBeenCalled();
  },
  setupPagedRows = function setupPagedRows(): {
    readonly click: Mock;
    readonly first: ReturnType<typeof makeRow>;
    readonly result: ReturnType<typeof setup>["result"];
    readonly second: ReturnType<typeof makeRow>;
  } {
    const list = makeShell(),
      first = makeRow(rect({ bottom: 160, top: 120 })),
      second = makeRow(rect({ bottom: 200, top: 160 })),
      click = vi.fn((): void => {});
    second.checkbox.addEventListener("click", click);
    {
      const { result } = setup({ list });
      return { click, first, result, second };
    }
  },
  pressListKey = function pressListKey({
    key,
    result,
    target,
  }: {
    readonly key: string;
    readonly result: ReturnType<typeof setup>["result"];
    readonly target: LockedHTMLElement;
  }): void {
    act(() => {
      result.current.handleListKeyDown(keyEvent(key, { target }));
    });
  },
  exercisePagedRows = function exercisePagedRows(): void {
    const { click, first, result, second } = setupPagedRows();

    act(() => {
      result.current.registerRowElement(1, first.row);
      result.current.registerRowElement(2, second.row);
      result.current.focusFirstRow();
    });
    pressListKey({ key: "PageDown", result, target: first.checkbox });

    expect(second.checkbox).toHaveFocus();

    pressListKey({ key: "Home", result, target: second.checkbox });
    pressListKey({ key: "Enter", result, target: second.checkbox });

    expect(first.checkbox).toHaveFocus();
    expect(click).toHaveBeenCalled();
  },
  exerciseRegisteredRemoval = function exerciseRegisteredRemoval(): void {
    const { result } = setup();
    {
      const { row } = makeRow();

      act(() => {
        result.current.registerRowElement(1, row);
        result.current.registerRowElement(1);
        result.current.registerThumbElement(1);
      });
    }

    expect(result.current.thumbPreview).toBeUndefined();
  },
  registerModifiedKeysTest = function registerModifiedKeysTest(): void {
    test("ignores modified keys and non-row controls", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseModifiedKeys);
    });
  },
  registerEmptyListTest = function registerEmptyListTest(): void {
    test("handles empty lists and all-added lists without moving focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseEmptyAndAllAdded);
    });
  },
  registerAddedRowsTest = function registerAddedRowsTest(): void {
    test("skips disabled added rows and empty edge jumps", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseAddedRowsSkipped);
    });
  },
  registerPagedRowsTest = function registerPagedRowsTest(): void {
    test("pages through rows and activates a checkbox with Enter", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exercisePagedRows);
    });
  },
  registerRemovalTest = function registerRemovalTest(): void {
    test("removes registered rows and thumbs", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseRegisteredRemoval);
    });
  };

vi.mock("../../src/lib/use-virtualizer", (): MockVirtualizerModule => {
  const returnValue = {
    default: (): MockVirtualizer => {
      const returnValue = {
        getTotalSize: (): number => 0,
        getVirtualItems: (): never[] => [],
        scrollToIndex: virtual.scrollToIndex,
        scrollToOffset: virtual.scrollToOffset,
      };
      return returnValue;
    },
  };
  return returnValue;
});

describe("useShowcasePickerList keyboard guards", () => {
  registerModifiedKeysTest();
  registerEmptyListTest();
  registerAddedRowsTest();
  registerPagedRowsTest();
  registerRemovalTest();
});
