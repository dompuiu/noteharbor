import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import pinningHarnessModule from "./notes-table-pinning-harness";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    DRAG_PAN_SCROLL_LEFT,
    armHorizontalOverflow,
    exerciseKeyboardPan,
    exerciseScrollShadow,
    pointerEvent,
    renderTable,
    setupTest,
  } = pinningHarnessModule,
  PAN_START_X = 900,
  PAN_END_X = 800,
  showsPanShadowOnly = async function showsPanShadowOnly(): Promise<void> {
    const { container } = renderTable();
    await screen.findByText("Fr. 2300");
    exerciseScrollShadow(container);
  },
  shadowStateSyncKeyboard =
    async function shadowStateSyncKeyboard(): Promise<void> {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("Fr. 2300");
      await exerciseKeyboardPan(container, user);
    },
  pinDragEvent = function pinDragEvent(
    type: string,
    button: number,
    clientX: number,
  ): Event {
    return pointerEvent(type, {
      button,
      clientX,
      clientY: 300,
      pointerId: 7,
      pointerType: "mouse",
    });
  },
  dispatchPinDrag = function dispatchPinDrag(catalog: LockedHTMLElement): void {
    catalog.dispatchEvent(pinDragEvent("pointerdown", 0, PAN_START_X));
    catalog.dispatchEvent(pinDragEvent("pointermove", -1, PAN_END_X));
  },
  pinnedCellStaysPan = async function pinnedCellStaysPan(): Promise<void> {
    const { container } = renderTable(),
      catalog = await screen.findByText("Fr. 2300"),
      scroller = armHorizontalOverflow(container);

    dispatchPinDrag(catalog);

    await waitFor(() => {
      expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
    });

    expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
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
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table pinned column panning", () => {
  test("shows the pan shadow only while the columns are scrolled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, showsPanShadowOnly);
  });

  test("keeps the shadow state in sync when the keyboard pans", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, shadowStateSyncKeyboard);
  });

  test("a pinned cell stays a pan surface", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, pinnedCellStaysPan);
  });
});
