import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import namedRecordsTableSupportModule from "./named-records-table.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

interface DataTransferStub {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: (format: string, data: string) => void;
  readonly setDragImage: (
    image: LockedElement | null | undefined,
    x: number,
    y: number,
  ) => void;
}

const {
    DRAG_HANDLE_DOT_COUNT,
    Harness,
    THIRD_RECORD_ID,
    dragEvent,
    makeDataTransfer,
    renderTable,
    rowFor,
    setupTest,
  } = namedRecordsTableSupportModule,
  POINTER_ABOVE_ROW_Y = -5,
  POINTER_BELOW_ROW_Y = 400,
  dispatchDragStart = function dispatchDragStart(
    handle: LockedHTMLElement,
    dataTransfer: DataTransferStub,
  ): void {
    act(() => {
      handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
  },
  dispatchDragOver = function dispatchDragOver(
    targetRow: LockedHTMLElement,
    clientY: number,
    dataTransfer: DataTransferStub,
  ): void {
    act(() => {
      targetRow.dispatchEvent(dragEvent("dragover", { clientY, dataTransfer }));
    });
  },
  dispatchDrop = function dispatchDrop(
    targetRow: LockedHTMLElement,
    clientY: number,
    dataTransfer: DataTransferStub,
  ): void {
    act(() => {
      targetRow.dispatchEvent(dragEvent("drop", { clientY, dataTransfer }));
    });
  },
  dispatchDragLeave = function dispatchDragLeave(
    targetRow: LockedHTMLElement,
    detail: {
      readonly clientY: number;
      readonly dataTransfer: DataTransferStub;
      readonly relatedTarget: LockedElement | null;
    },
  ): void {
    act(() => {
      targetRow.dispatchEvent(dragEvent("dragleave", detail));
    });
  },
  hoverPlaceholderAndLeave = function hoverPlaceholderAndLeave(
    targetRow: LockedHTMLElement,
    container: LockedHTMLElement,
    dataTransfer: DataTransferStub,
  ): void {
    const placeholder = container.querySelector(".table-drop-placeholder-row");

    expect(placeholder).not.toBeNull();

    dispatchDragLeave(targetRow, {
      clientY: POINTER_BELOW_ROW_Y,
      dataTransfer,
      relatedTarget: placeholder,
    });
  },
  expectDropPlaceholderPresent = function expectDropPlaceholderPresent(
    container: LockedHTMLElement,
  ): void {
    expect(
      container.querySelector(".table-drop-placeholder-row"),
    ).not.toBeNull();
  },
  expectRenderedRowNames = function expectRenderedRowNames(
    container: LockedHTMLElement,
    names: readonly string[],
  ): void {
    const renderedNames = Array.from(
      container.querySelectorAll(
        ":scope tbody tr.named-record-row .named-records-name-cell",
      ),
      (cell: LockedElement) => cell.textContent,
    );

    expect(renderedNames).toStrictEqual(names);
  },
  expectReorderedRows = async function expectReorderedRows(
    container: LockedHTMLElement,
    onReorder: () => unknown,
  ): Promise<void> {
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledWith([2, THIRD_RECORD_ID, 1]);
    });

    await waitFor(() => {
      expectRenderedRowNames(container, ["Beta", "Gamma", "Alpha"]);
    });
  },
  runTabSkip = async function runTabSkip(): Promise<void> {
    const user = userEvent.setup();
    render(<Harness onReorder={vi.fn()} />);

    {
      const row = rowFor("Alpha");
      act(() => {
        row.focus();
      });
    }
    await user.tab();

    // Alpha is already the default, so its star is disabled and the rename
    // Button is the row's first stop after the handle.
    expect(screen.getByRole("button", { name: "Rename Alpha" })).toHaveFocus();
  },
  runDropRowReorder = async function runDropRowReorder(): Promise<void> {
    const onReorder = vi.fn<() => Promise<void>>().mockResolvedValue(),
      { container } = render(<Harness onReorder={onReorder} />),
      handle = screen.getByLabelText("Reorder Alpha"),
      targetRow = rowFor("Gamma"),
      dataTransfer = makeDataTransfer();

    dispatchDragStart(handle, dataTransfer);
    dispatchDragOver(targetRow, POINTER_BELOW_ROW_Y, dataTransfer);

    expectDropPlaceholderPresent(container);

    dispatchDrop(targetRow, POINTER_BELOW_ROW_Y, dataTransfer);
    await expectReorderedRows(container, onReorder);
  },
  runNoopDrop = function runNoopDrop(): void {
    const onReorder = vi.fn<() => Promise<void>>().mockResolvedValue();
    render(<Harness onReorder={onReorder} />);

    {
      const handle = screen.getByLabelText("Reorder Beta"),
        targetRow = rowFor("Gamma"),
        dataTransfer = makeDataTransfer();

      dispatchDragStart(handle, dataTransfer);
      // A negative clientY is above the row's (all-zero) rect midpoint, so
      // The computed placement is "before" — which leaves the order unchanged.
      dispatchDragOver(targetRow, POINTER_ABOVE_ROW_Y, dataTransfer);
      dispatchDrop(targetRow, POINTER_ABOVE_ROW_Y, dataTransfer);
    }

    expect(onReorder).not.toHaveBeenCalled();
  },
  runPlaceholderHover = function runPlaceholderHover(): void {
    const onReorder = vi.fn<() => Promise<void>>().mockResolvedValue(),
      { container } = render(<Harness onReorder={onReorder} />),
      handle = screen.getByLabelText("Reorder Alpha"),
      targetRow = rowFor("Gamma"),
      dataTransfer = makeDataTransfer();

    dispatchDragStart(handle, dataTransfer);
    dispatchDragOver(targetRow, POINTER_BELOW_ROW_Y, dataTransfer);
    hoverPlaceholderAndLeave(targetRow, container, dataTransfer);

    expectDropPlaceholderPresent(container);
  };

describe("named records reorder absent", () => {
  test("no drag handles appear when the caller does not accept reorders", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderTable();

      expect(screen.queryByLabelText("Reorder Alpha")).not.toBeInTheDocument();
    });
  });
});

describe("named records reorder handle dots", () => {
  test("the drag handle shows the banknote table's six dots", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      render(<Harness onReorder={vi.fn()} />);

      const handle = screen.getByLabelText("Reorder Alpha");

      expect(
        handle.querySelectorAll(":scope .drag-handle-dots span"),
      ).toHaveLength(DRAG_HANDLE_DOT_COUNT);
    });
  });
});

describe("named records reorder tab skip", () => {
  test("tabbing from a row skips the pointer-only drag handle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTabSkip);
  });
});

describe("named records reorder drop order", () => {
  test("dropping a row hands the caller the new id order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDropRowReorder);
  });
});

describe("named records reorder noop drop", () => {
  test("dropping a row back where it started does not persist a no-op order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNoopDrop);
  });
});

describe("named records reorder placeholder hover", () => {
  test("hovering the placeholder keeps the drop target steady", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPlaceholderHover);
  });
});
