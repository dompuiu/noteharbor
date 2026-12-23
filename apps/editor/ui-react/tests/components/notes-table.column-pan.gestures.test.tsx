import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import columnPanAssertions from "./notes-table.column-pan.assertions";
import columnPanSupport from "./notes-table.column-pan.support";
import runWithSetupModule from "../support/run-with-setup";
import testWindow from "../support/window";
import userEvent from "@testing-library/user-event";

var { getNotes } = apiModule;

const {
    DRAG_PAN_SCROLL_LEFT,
    RESUME_PAN_SCROLL_LEFT,
    armHorizontalOverflow,
    notePayload,
    pointerEvent,
    renderTable,
    requireElement,
    setupTest,
  } = columnPanSupport,
  { assertFirstRowKeepsPanFocus, focusRowAndWaitActive, pointerDragToPan } =
    columnPanAssertions;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.column-pan.virtualizer");
  return virtualizerModule;
});

describe("notes table column panning", () => {
  test("dragging a row pans the table instead of selecting text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        cell = await screen.findByText("ZZTEST"),
        scroller = armHorizontalOverflow(container);

      cell.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
      cell.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
      });

      cell.dispatchEvent(
        pointerEvent("pointerup", {
          button: 0,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
    });
  });

  test("panning from another row keeps the active row's focus and highlight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [notePayload(1, "AAAA"), notePayload(2, "BBBB")],
      });
      const { container } = renderTable(),
        user = userEvent.setup(),
        first = await screen.findByText("AAAA"),
        firstRow = requireElement(
          first.closest<HTMLElement>("tr"),
          "first row",
        ),
        second = await screen.findByText("BBBB"),
        secondRow = requireElement(
          second.closest<HTMLElement>("tr"),
          "second row",
        ),
        scroller = armHorizontalOverflow(container);

      await focusRowAndWaitActive(firstRow);
      await pointerDragToPan(user, second, scroller);
      assertFirstRowKeepsPanFocus(firstRow, secondRow);

      // The pan captured the pointer, so the dragged row's own mouseup never
      // Ran: keyboard focus after the pan must still paint the cursor.
      await focusRowAndWaitActive(secondRow);

      expect(firstRow).not.toHaveClass("table-row-link--active");
    });
  });

  // A window switch mid-pan never delivers pointerup to the scroller, and the
  // Capture can outlive the gesture. Blur ends the pan so the grabbing cursor
  // Does not stick, and the next gesture starts clean.
  test("switching windows mid-pan ends the pan", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        cell = await screen.findByText("ZZTEST"),
        scroller = armHorizontalOverflow(container);

      cell.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
      cell.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller).toHaveClass("is-panning");
      });

      fireEvent.blur(testWindow);

      expect(scroller).not.toHaveClass("is-panning");

      cell.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 8,
          pointerType: "mouse",
        }),
      );
      cell.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 850,
          clientY: 300,
          pointerId: 8,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(RESUME_PAN_SCROLL_LEFT);
      });
    });
  });
});
