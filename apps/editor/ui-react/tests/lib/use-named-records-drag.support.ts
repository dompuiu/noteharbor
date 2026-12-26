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

interface DragEventOptions {
  readonly clientY?: number;
  readonly currentTarget?: LockedHTMLElement;
  readonly relatedTarget?: LockedEventTarget;
}

interface DragCallbacks {
  readonly onError: Mock<() => void>;
  readonly onReorder: Mock<() => Promise<void>>;
  readonly releaseFocusLatch: Mock<() => void>;
}

interface DragHarness extends DragCallbacks {
  readonly result: {
    readonly current: {
      readonly beginDrag: (
        recordId: number,
        event: LockedReactDragEvent<LockedHTMLButtonElement>,
      ) => void;
      readonly clearDrag: () => void;
      readonly draggedId: number | undefined;
      readonly dropTarget: NamedRecordDropTarget | undefined;
      readonly handleBodyDragOver: (
        event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
      ) => void;
      readonly handleBodyDrop: (
        event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
      ) => void;
      readonly handleRowDragOver: (
        recordId: number,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly handleRowDrop: (
        recordId: number,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly leaveRow: (
        recordId: number,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
    };
  };
}

interface DragSetupResult extends DragHarness {
  readonly row: HTMLTableRowElement;
}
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
  makeDragEventData = function makeDragEventData({
    clientY = DEFAULT_CLIENT_Y,
    currentTarget = document.createElement("tr"),
    relatedTarget,
  }: DragEventOptions = {}): unknown {
    return {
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
  },
  dragEvent = function dragEvent(
    options: DragEventOptions = {},
  ): TestDragEvent {
    const currentTarget = options.currentTarget ?? document.createElement("tr"),
      event = makeDragEventData({ ...options, currentTarget });
    Reflect.set(currentTarget, "getBoundingClientRect", () => rect());
    if (!isDragEvent(event)) {
      throw new TypeError("Expected a drag event");
    }
    return event;
  },
  makeDragCallbacks = function makeDragCallbacks(): DragCallbacks {
    return {
      onError: vi.fn<() => void>(),
      onReorder: vi.fn<() => Promise<void>>().mockResolvedValue(),
      releaseFocusLatch: vi.fn<() => void>(),
    };
  },
  makeDragRow = function makeDragRow(): HTMLTableRowElement {
    const row = document.createElement("tr");
    row.getBoundingClientRect = (): DOMRect => rect();
    return row;
  },
  renderDragHook = function renderDragHook(
    overrides: Readonly<Record<string, unknown>>,
  ): DragSetupResult {
    const row = makeDragRow(),
      rowReferences = { current: new Map([[1, row]]) },
      callbacks = makeDragCallbacks(),
      { result } = renderHook(() => {
        const returnValue = useNamedRecordsDrag({
          canReorder: true,
          onError: callbacks.onError,
          onReorder: callbacks.onReorder,
          records,
          releaseFocusLatch: callbacks.releaseFocusLatch,
          rowRefs: rowReferences,
          ...overrides,
        });
        return returnValue;
      });
    return { ...callbacks, result, row };
  },
  setup = function setup(
    overrides: Readonly<Record<string, unknown>> = {},
  ): DragSetupResult {
    return renderDragHook(overrides);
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
    body.append(domTypeGuards.requireNode(row), child);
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
