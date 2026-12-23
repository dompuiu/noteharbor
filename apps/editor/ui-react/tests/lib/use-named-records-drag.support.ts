import { type Mock, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { NamedRecordDropTarget } from "../../src/lib/named-records";
import domTypeGuards from "../../src/lib/dom-guards";
import useNamedRecordsDrag from "../../src/lib/use-named-records-drag";

interface DragRecord {
  readonly id: number;
  readonly name: string;
  readonly isDefault: boolean;
}

type NamedDragController = Readonly<ReturnType<typeof useNamedRecordsDrag>>;

interface NamedDragResult {
  readonly current: NamedDragController;
}

type TestDragEvent = LockedReactDragEvent<
  LockedHTMLButtonElement &
    LockedHTMLTableRowElement &
    LockedHTMLTableSectionElement
>;

const DEFAULT_ROW_HEIGHT = 40,
  DEFAULT_CLIENT_Y = 10,
  MISSING_ROW_ID = 99,
  records: DragRecord[] = [
    { id: 1, isDefault: true, name: "First" },
    { id: 2, isDefault: false, name: "Second" },
  ],
  rect = function rect(): DOMRect {
    return {
      bottom: DEFAULT_ROW_HEIGHT,
      height: DEFAULT_ROW_HEIGHT,
      left: 0,
      right: 100,
      toJSON: () => ({}),
      top: 0,
      width: 100,
      x: 0,
      y: 0,
    };
  },
  isDragEvent = function isDragEvent(value: unknown): value is TestDragEvent {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "currentTarget" in value &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  dragEvent = function dragEvent({
    clientY = DEFAULT_CLIENT_Y,
    currentTarget = document.createElement("tr"),
    relatedTarget,
  }: {
    readonly clientY?: number;
    readonly currentTarget?: LockedHTMLElement;
    readonly relatedTarget?: LockedEventTarget;
  } = {}): TestDragEvent {
    const event = {
      clientY,
      currentTarget,
      dataTransfer: {
        effectAllowed: "",
        setData: vi.fn<() => void>(),
        setDragImage: vi.fn<() => void>(),
      },
      defaultPrevented: false,
      preventDefault: vi.fn<() => void>(),
      relatedTarget,
      stopPropagation: vi.fn<() => void>(),
    };
    Reflect.set(currentTarget, "getBoundingClientRect", () => rect());
    if (!isDragEvent(event)) {
      throw new TypeError("Expected a drag event");
    }
    return event;
  },
  setup = function setup(overrides: Readonly<Record<string, unknown>> = {}): {
    onError: Mock;
    onReorder: Mock<() => Promise<void>>;
    releaseFocusLatch: Mock;
    result: {
      current: {
        beginDrag: (
          recordId: number,
          event: LockedReactDragEvent<LockedHTMLButtonElement>,
        ) => void;
        clearDrag: () => void;
        draggedId: number | undefined;
        dropTarget: NamedRecordDropTarget | undefined;
        handleBodyDragOver: (
          event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
        ) => void;
        handleBodyDrop: (
          event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
        ) => void;
        handleRowDragOver: (
          recordId: number,
          event: LockedReactDragEvent<LockedHTMLTableRowElement>,
        ) => void;
        handleRowDrop: (
          recordId: number,
          event: LockedReactDragEvent<LockedHTMLTableRowElement>,
        ) => void;
        leaveRow: (
          recordId: number,
          event: LockedReactDragEvent<LockedHTMLTableRowElement>,
        ) => void;
      };
    };
    row: HTMLTableRowElement;
  } {
    const row = document.createElement("tr");
    row.getBoundingClientRect = (): DOMRect => rect();
    {
      const rowReferences = { current: new Map([[1, row]]) },
        onError = vi.fn<() => void>(),
        onReorder = vi.fn(async () => {}),
        releaseFocusLatch = vi.fn<() => void>(),
        { result } = renderHook(() => {
          const returnValue = useNamedRecordsDrag({
            canReorder: true,
            onError,
            onReorder,
            records,
            releaseFocusLatch,
            rowRefs: rowReferences,
            ...overrides,
          });
          return returnValue;
        });
      return { onError, onReorder, releaseFocusLatch, result, row };
    }
  },
  rowFor = function rowFor(id: number): HTMLTableRowElement {
    const row = document.createElement("tr");
    row.dataset.id = String(id);
    row.getBoundingClientRect = (): DOMRect => rect();
    {
      const table = document.createElement("tbody");
      table.append(row);
    }
    return row;
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
  },
  beginRowDragPreview = function beginRowDragPreview(
    result: NamedDragResult,
    event: ReturnType<typeof dragEvent>,
  ): void {
    act(() => {
      result.current.beginDrag(1, event);
    });

    expect(document.body.querySelectorAll(".table-drag-preview")).toHaveLength(
      1,
    );
    expect(result.current.draggedId).toBe(1);
  },
  leavePreviewRowIntoBody = function leavePreviewRowIntoBody(
    result: NamedDragResult,
    row: LockedHTMLElement,
  ): void {
    const body = document.createElement("tbody"),
      child = document.createElement("td");
    body.append(domTypeGuards.requireNode(row));
    body.append(child);
    act(() => {
      result.current.leaveRow(
        1,
        dragEvent({ currentTarget: body, relatedTarget: child }),
      );
    });

    expect(result.current.dropTarget).not.toBeNull();

    act(() => {
      result.current.leaveRow(1, dragEvent({ currentTarget: body }));
    });
  },
  clearDraggedRow = function clearDraggedRow(
    result: NamedDragResult,
    releaseFocusLatch: unknown,
  ): void {
    act(() => {
      result.current.clearDrag();
    });

    expect(result.current.draggedId).toBeUndefined();
    expect(releaseFocusLatch).toHaveBeenCalled();
    expect(document.body.querySelectorAll(".table-drag-preview")).toHaveLength(
      0,
    );
  },
  beginDragOverSecondRow = function beginDragOverSecondRow(
    result: NamedDragResult,
  ): void {
    act(() => {
      result.current.beginDrag(1, dragEvent());
      result.current.handleRowDragOver(1, dragEvent());
    });
  },
  beginDragAndDropOnBody = async function beginDragAndDropOnBody(
    result: NamedDragResult,
  ): Promise<void> {
    act(() => {
      result.current.beginDrag(1, dragEvent());
    });
    const bodyEvent = dragEvent();
    await act(async () => {
      result.current.handleBodyDrop(bodyEvent);
      await Promise.resolve();
    });

    expect(bodyEvent.preventDefault).toHaveBeenCalled();
  },
  dropOnSecondRow = async function dropOnSecondRow(
    result: NamedDragResult,
  ): Promise<void> {
    await act(async () => {
      result.current.handleRowDrop(
        2,
        dragEvent({ clientY: 30, currentTarget: rowFor(2) }),
      );
      await Promise.resolve();
    });
  },
  support = {
    MISSING_ROW_ID,
    beginDragAndDropOnBody,
    beginDragOverSecondRow,
    beginRowDragPreview,
    clearDraggedRow,
    dragEvent,
    dropOnSecondRow,
    leavePreviewRowIntoBody,
    records,
    setup,
    setupTest,
  };

export default support;
