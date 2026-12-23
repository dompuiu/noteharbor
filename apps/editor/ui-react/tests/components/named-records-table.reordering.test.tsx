import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import namedRecordsTableSupportModule from "./named-records-table.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
  DRAG_HANDLE_DOT_COUNT,
  Harness,
  THIRD_RECORD_ID,
  dragEvent,
  makeDataTransfer,
  renderTable,
  rowFor,
  setupTest,
} = namedRecordsTableSupportModule;

describe("named records table reordering", () => {
  test("no drag handles appear when the caller does not accept reorders", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderTable();

      expect(screen.queryByLabelText("Reorder Alpha")).not.toBeInTheDocument();
    });
  });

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

  test("tabbing from a row skips the pointer-only drag handle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
      expect(
        screen.getByRole("button", { name: "Rename Alpha" }),
      ).toHaveFocus();
    });
  });

  test("dropping a row hands the caller the new id order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onReorder = vi.fn(async () => {}),
        { container } = render(<Harness onReorder={onReorder} />),
        handle = screen.getByLabelText("Reorder Alpha"),
        targetRow = rowFor("Gamma"),
        dataTransfer = makeDataTransfer();

      act(() => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });

      act(() => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });

      expect(
        container.querySelector(".table-drop-placeholder-row"),
      ).not.toBeNull();

      act(() => {
        targetRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });

      await waitFor(() => {
        expect(onReorder).toHaveBeenCalledWith([2, THIRD_RECORD_ID, 1]);
      });

      await waitFor(() => {
        const names = Array.from(
          container.querySelectorAll(
            ":scope tbody tr.named-record-row .named-records-name-cell",
          ),
          (cell: LockedElement) => cell.textContent,
        );

        expect(names).toStrictEqual(["Beta", "Gamma", "Alpha"]);
      });
    });
  });

  test("dropping a row back where it started does not persist a no-op order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onReorder = vi.fn(async () => {});
      render(<Harness onReorder={onReorder} />);

      {
        const handle = screen.getByLabelText("Reorder Beta"),
          targetRow = rowFor("Gamma"),
          dataTransfer = makeDataTransfer();

        act(() => {
          handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
        });
        act(() => {
          // A negative clientY is above the row's (all-zero) rect midpoint, so
          // The computed placement is "before" — which leaves the order unchanged.
          targetRow.dispatchEvent(
            dragEvent("dragover", { clientY: -5, dataTransfer }),
          );
        });
        act(() => {
          targetRow.dispatchEvent(
            dragEvent("drop", { clientY: -5, dataTransfer }),
          );
        });
      }

      expect(onReorder).not.toHaveBeenCalled();
    });
  });

  test("hovering the placeholder keeps the drop target steady", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onReorder = vi.fn(async () => {}),
        { container } = render(<Harness onReorder={onReorder} />),
        handle = screen.getByLabelText("Reorder Alpha"),
        targetRow = rowFor("Gamma"),
        dataTransfer = makeDataTransfer();

      act(() => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });

      {
        const placeholder = container.querySelector(
          ".table-drop-placeholder-row",
        );

        expect(placeholder).not.toBeNull();

        act(() => {
          targetRow.dispatchEvent(
            dragEvent("dragleave", {
              clientY: 400,
              dataTransfer,
              relatedTarget: placeholder,
            }),
          );
        });
      }

      expect(
        container.querySelector(".table-drop-placeholder-row"),
      ).not.toBeNull();
    });
  });
});
