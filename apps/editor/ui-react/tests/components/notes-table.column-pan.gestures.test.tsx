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
    columnPanAssertions,
  DRAG_START_X = 900,
  DRAG_MOVE_X = 800,
  DRAG_RESUME_X = 850,
  DRAG_Y = 300,
  FIRST_POINTER_ID = 7,
  SECOND_POINTER_ID = 8,
  dispatchDragStart = function dispatchDragStart(
    cell: LockedHTMLElement,
    pointerId: number,
  ): void {
    cell.dispatchEvent(
      pointerEvent("pointerdown", {
        button: 0,
        clientX: DRAG_START_X,
        clientY: DRAG_Y,
        pointerId,
        pointerType: "mouse",
      }),
    );
  },
  dispatchDragMove = function dispatchDragMove(
    cell: LockedHTMLElement,
    pointerId: number,
    clientX: number,
  ): void {
    cell.dispatchEvent(
      pointerEvent("pointermove", {
        button: -1,
        clientX,
        clientY: DRAG_Y,
        pointerId,
        pointerType: "mouse",
      }),
    );
  },
  dispatchDragEnd = function dispatchDragEnd(
    cell: LockedHTMLElement,
    pointerId: number,
  ): void {
    cell.dispatchEvent(
      pointerEvent("pointerup", {
        button: 0,
        clientX: DRAG_MOVE_X,
        clientY: DRAG_Y,
        pointerId,
        pointerType: "mouse",
      }),
    );
  },
  runDragPanTest = async function runDragPanTest(): Promise<void> {
    const { container } = renderTable(),
      cell = await screen.findByText("ZZTEST"),
      scroller = armHorizontalOverflow(container);

    dispatchDragStart(cell, FIRST_POINTER_ID);
    dispatchDragMove(cell, FIRST_POINTER_ID, DRAG_MOVE_X);

    await waitFor(() => {
      expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
    });
    dispatchDragEnd(cell, FIRST_POINTER_ID);
  },
  elementRowFor = async function elementRowFor(denomination: string): Promise<{
    readonly cell: HTMLElement;
    readonly row: HTMLElement;
  }> {
    const cell = await screen.findByText(denomination),
      row = requireElement(
        cell.closest<HTMLElement>("tr"),
        `${denomination} row`,
      );
    return { cell, row };
  },
  runOtherRowFocusTest = async function runOtherRowFocusTest(): Promise<void> {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [notePayload(1, "AAAA"), notePayload(2, "BBBB")],
    });
    const { container } = renderTable(),
      user = userEvent.setup(),
      { row: firstRow } = await elementRowFor("AAAA"),
      { cell: second, row: secondRow } = await elementRowFor("BBBB"),
      scroller = armHorizontalOverflow(container);

    await focusRowAndWaitActive(firstRow);
    await pointerDragToPan(user, second, scroller);
    assertFirstRowKeepsPanFocus(firstRow, secondRow);

    // The pan captured the pointer, so the dragged row's own mouseup never
    // Ran: keyboard focus after the pan must still paint the cursor.
    await focusRowAndWaitActive(secondRow);

    expect(firstRow).not.toHaveClass("table-row-link--active");
  },
  runWindowSwitchTest = async function runWindowSwitchTest(): Promise<void> {
    const { container } = renderTable(),
      cell = await screen.findByText("ZZTEST"),
      scroller = armHorizontalOverflow(container);
    dispatchDragStart(cell, FIRST_POINTER_ID);
    dispatchDragMove(cell, FIRST_POINTER_ID, DRAG_MOVE_X);

    await waitFor(() => {
      expect(scroller).toHaveClass("is-panning");
    });
    fireEvent.blur(testWindow);

    expect(scroller).not.toHaveClass("is-panning");

    dispatchDragStart(cell, SECOND_POINTER_ID);
    dispatchDragMove(cell, SECOND_POINTER_ID, DRAG_RESUME_X);
    await waitFor(() => {
      expect(scroller.scrollLeft).toBe(RESUME_PAN_SCROLL_LEFT);
    });
  },
  registerGestureTests = function registerGestureTests(): void {
    test("dragging a row pans the table instead of selecting text", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runDragPanTest);
    });

    test("panning from another row keeps the active row's focus and highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runOtherRowFocusTest);
    });

    test("switching windows mid-pan ends the pan", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runWindowSwitchTest);
    });
  };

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

// A window switch mid-pan never delivers pointerup to the scroller, and the
// Capture can outlive the gesture. Blur ends the pan so the grabbing cursor
// Does not stick, and the next gesture starts clean.
describe("notes table column panning", () => {
  registerGestureTests();
});
