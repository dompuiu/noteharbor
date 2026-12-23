import { type Mock, describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import showcasePickerListSupport from "./use-showcase-picker-list.support";

const virtual = {
    scrollToIndex: vi.fn(),
    scrollToOffset: vi.fn(),
  },
  { keyEvent, makeRow, makeShell, rect, setup, setupTest } =
    showcasePickerListSupport;

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: () => {
      getTotalSize: () => number;
      getVirtualItems: () => never[];
      scrollToIndex: Mock;
      scrollToOffset: Mock;
    };
  } => {
    const returnValue = {
      default: (): {
        getTotalSize: () => number;
        getVirtualItems: () => never[];
        scrollToIndex: Mock;
        scrollToOffset: Mock;
      } => {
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
  },
);

describe("useShowcasePickerList keyboard guards", () => {
  test("ignores modified keys and non-row controls", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { row, checkbox } = makeRow();
      row.append(checkbox);
      {
        const { result } = setup();

        act(() => {
          result.current.handleListKeyDown(
            keyEvent("ArrowDown", { metaKey: true }),
          );
          result.current.handleListKeyDown(
            keyEvent("ArrowDown", { target: row }),
          );
          result.current.handleListKeyDown(
            keyEvent("Enter", { target: checkbox }),
          );
        });
      }

      expect(row).not.toHaveFocus();
    });
  });

  test("handles empty lists and all-added lists without moving focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

      {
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
      }
    });
  });

  test("skips disabled added rows and empty edge jumps", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("pages through rows and activates a checkbox with Enter", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const list = makeShell(),
        first = makeRow(rect({ bottom: 160, top: 120 })),
        second = makeRow(rect({ bottom: 200, top: 160 })),
        click = vi.fn((): void => {});

      second.checkbox.addEventListener("click", click);

      {
        const { result } = setup({ list });

        act(() => {
          result.current.registerRowElement(1, first.row);
          result.current.registerRowElement(2, second.row);
          result.current.focusFirstRow();
        });
        act(() => {
          result.current.handleListKeyDown(
            keyEvent("PageDown", { target: first.checkbox }),
          );
        });

        expect(second.checkbox).toHaveFocus();

        act(() => {
          result.current.handleListKeyDown(
            keyEvent("Home", { target: second.checkbox }),
          );
          result.current.handleListKeyDown(
            keyEvent("Enter", { target: second.checkbox }),
          );
        });

        expect(first.checkbox).toHaveFocus();
        expect(click).toHaveBeenCalled();
      }
    });
  });

  test("removes registered rows and thumbs", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });
});
