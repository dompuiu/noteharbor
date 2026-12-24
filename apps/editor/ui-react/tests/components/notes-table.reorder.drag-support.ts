import { act, screen } from "@testing-library/react";
import { expect, vi } from "vitest";
import reorderSupportModule from "./notes-table.reorder.support";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

const {
    INITIAL_SCROLL_TOP,
    ROW_HEIGHT,
    SCROLLER_TOP,
    SHELL_TOP,
    TABLE_BOTTOM,
    requireElement,
    rowFor,
  } = reorderSupportModule,
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): TestDataTransfer {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn<() => void>(),
      setDragImage: vi.fn<() => void>(),
    };
  },
  bounds = function bounds(top: number, bottom: number): DOMRect {
    return {
      bottom,
      height: bottom - top,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top,
      width: 1000,
      x: 0,
      y: top,
    };
  },
  boundsForElement = function boundsForElement(
    element: LockedHTMLElement,
    shell: LockedElement,
    scroller: LockedElement,
  ): DOMRect {
    if (element === shell) {
      return bounds(SHELL_TOP, TABLE_BOTTOM);
    }
    if (element === scroller) {
      return bounds(SCROLLER_TOP, TABLE_BOTTOM);
    }
    return bounds(0, ROW_HEIGHT);
  },
  dispatchDrag = function dispatchDrag(
    element: LockedElement,
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): void {
    act(() => {
      element.dispatchEvent(dragEvent(type, properties));
    });
  },
  dragHandleToTarget = function dragHandleToTarget(
    handle: LockedElement,
    targetRow: LockedElement,
  ): void {
    const dataTransfer = makeDataTransfer();
    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  startHoverGapDrag = function startHoverGapDrag(
    handle: LockedElement,
    targetRow: LockedElement,
  ): TestDataTransfer {
    const dataTransfer = makeDataTransfer();
    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    return dataTransfer;
  },
  expectDropPlaceholder = function expectDropPlaceholder(
    container: LockedHTMLElement,
  ): LockedElement {
    const placeholder = requireElement(
      container.querySelector(".table-drop-placeholder-row"),
    );

    expect(placeholder).not.toBeNull();

    return placeholder;
  },
  leaveForPlaceholder = function leaveForPlaceholder(
    targetRow: LockedElement,
    placeholder: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    // The placeholder now sits under the pointer. Leaving the row for the
    // Placeholder must NOT clear the target, otherwise the placeholder
    // Unmounts and remounts in a loop (the flicker this fixes).
    dispatchDrag(targetRow, "dragleave", {
      clientY: 400,
      dataTransfer,
      relatedTarget: placeholder,
    });
  },
  leaveAndDropOnPlaceholder = function leaveAndDropOnPlaceholder(
    container: LockedHTMLElement,
    targetRow: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    const placeholder = expectDropPlaceholder(container);
    leaveForPlaceholder(targetRow, placeholder, dataTransfer);

    expect(
      container.querySelector(".table-drop-placeholder-row"),
    ).not.toBeNull();

    // Releasing over the placeholder still commits the reorder.
    dispatchDrag(placeholder, "drop", { clientY: 400, dataTransfer });
  },
  hoverGapDragSequence = function hoverGapDragSequence(
    container: LockedHTMLElement,
    handle: LockedElement,
    targetRow: LockedElement,
  ): void {
    const dataTransfer = startHoverGapDrag(handle, targetRow);
    leaveAndDropOnPlaceholder(container, targetRow, dataTransfer);
  },
  assertRailBandDoesNotScroll = function assertRailBandDoesNotScroll(
    scroller: LockedHTMLElement,
    shell: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    // The pointer is in the rail's band: inside the old top hot zone but
    // Above the rows, so nothing should move.
    dispatchDrag(shell, "dragover", { clientY: 120, dataTransfer });

    expect(scroller.scrollTop).toBe(INITIAL_SCROLL_TOP);
  },
  assertScrollportEdgeScrolls = function assertScrollportEdgeScrolls(
    scroller: LockedHTMLElement,
    shell: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    // A drag just inside the scrollport's own top edge still scrolls.
    dispatchDrag(shell, "dragover", { clientY: 160, dataTransfer });

    expect(scroller.scrollTop).toBeLessThan(INITIAL_SCROLL_TOP);
  },
  verifyRailDragDoesNotScroll = function verifyRailDragDoesNotScroll({
    handle,
    scroller,
    shell,
  }: {
    readonly handle: LockedElement;
    readonly scroller: LockedHTMLElement;
    readonly shell: LockedElement;
  }): void {
    Reflect.set(scroller, "scrollTop", INITIAL_SCROLL_TOP);
    const dataTransfer = makeDataTransfer();
    dispatchDrag(handle, "dragstart", { dataTransfer });
    assertRailBandDoesNotScroll(scroller, shell, dataTransfer);
    assertScrollportEdgeScrolls(scroller, shell, dataTransfer);
    // Cancel the drag so the preview clone does not outlive the test.
    dispatchDrag(handle, "dragend", { dataTransfer });
  },
  dragFirstNoteToLast = async function dragFirstNoteToLast(
    container: LockedHTMLElement,
  ): Promise<void> {
    const handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC"),
      dataTransfer = makeDataTransfer();

    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  dragPointerRowToTarget = async function dragPointerRowToTarget(
    container: LockedHTMLElement,
  ): Promise<void> {
    const handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC"),
      dataTransfer = makeDataTransfer();

    expect(targetRow).not.toBeNull();

    // Real drags start with a mouse press on the handle, which must not
    // Select the row by itself — selection happens on drop below.
    act(() => {
      handle.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  dragSupport = {
    boundsForElement,
    dispatchDrag,
    dragFirstNoteToLast,
    dragHandleToTarget,
    dragPointerRowToTarget,
    hoverGapDragSequence,
    makeDataTransfer,
    verifyRailDragDoesNotScroll,
  };

export default dragSupport;
