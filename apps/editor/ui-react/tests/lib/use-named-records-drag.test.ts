import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { DragEvent } from "react";
import runWithSetupModule from "../support/run-with-setup";
import useNamedRecordsDrag from "../../src/lib/use-named-records-drag";

interface DragRecord {
  id: number;
  name: string;
  isDefault: boolean;
}

const DEFAULT_ROW_HEIGHT = 40,
  DEFAULT_CLIENT_Y = 10,
  MISSING_ROW_ID = 99,
  records: DragRecord[] = [
    { id: 1, isDefault: true, name: "First" },
    { id: 2, isDefault: false, name: "Second" },
  ],
  rect = function rect(top = 0, height = DEFAULT_ROW_HEIGHT): DOMRect {
    return {
      bottom: top + height,
      height,
      left: 0,
      right: 100,
      toJSON: () => ({}),
      top,
      width: 100,
      x: 0,
      y: top,
    };
  },
  dragEvent = function dragEvent({
    clientY = DEFAULT_CLIENT_Y,
    currentTarget = document.createElement("tr"),
    relatedTarget,
    defaultPrevented = false,
  }: {
    clientY?: number;
    currentTarget?: HTMLElement;
    relatedTarget?: EventTarget;
    defaultPrevented?: boolean;
  } = {}) {
    currentTarget.getBoundingClientRect = () => rect();
    return {
      clientY,
      currentTarget,
      dataTransfer: {
        effectAllowed: "",
        setData: vi.fn(),
        setDragImage: vi.fn(),
      },
      defaultPrevented,
      preventDefault: vi.fn(),
      relatedTarget,
      stopPropagation: vi.fn(),
    } as unknown as DragEvent<HTMLElement>;
  },
  setup = function setup(overrides: Record<string, unknown> = {}) {
    const row = document.createElement("tr");
    row.getBoundingClientRect = () => rect();
    {
      const rowReferences = { current: new Map([[1, row]]) },
        onError = vi.fn(),
        onReorder = vi.fn(async () => {}),
        releaseFocusLatch = vi.fn(),
        { result } = renderHook(() =>
          useNamedRecordsDrag({
            canReorder: true,
            onError,
            onReorder,
            records,
            releaseFocusLatch,
            rowRefs: rowReferences,
            ...overrides,
          }),
        );
      return { onError, onReorder, releaseFocusLatch, result, row };
    }
  },
  rowFor = function rowFor(id: number) {
    const row = document.createElement("tr");
    row.dataset.id = String(id);
    row.getBoundingClientRect = () => rect();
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
    result: NamedDragSetup["result"],
    event: ReturnType<typeof dragEvent>,
  ): void {
    act(() => {
      result.current.beginDrag(1, event as never);
    });

    expect(document.body.querySelectorAll(".table-drag-preview")).toHaveLength(
      1,
    );
    expect(result.current.draggedId).toBe(1);
  },
  leavePreviewRowIntoBody = function leavePreviewRowIntoBody(
    result: NamedDragSetup["result"],
    row: HTMLElement,
  ): void {
    const body = document.createElement("tbody"),
      child = document.createElement("td");
    body.append(row);
    body.append(child);
    act(() => {
      result.current.leaveRow(
        1,
        dragEvent({ currentTarget: body, relatedTarget: child }) as never,
      );
    });

    expect(result.current.dropTarget).not.toBeNull();

    act(() => {
      result.current.leaveRow(1, dragEvent({ currentTarget: body }) as never);
    });
  },
  clearDraggedRow = function clearDraggedRow(
    result: NamedDragSetup["result"],
    releaseFocusLatch: NamedDragSetup["releaseFocusLatch"],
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
    result: NamedDragSetup["result"],
  ): void {
    act(() => {
      result.current.beginDrag(1, dragEvent() as never);
      result.current.handleRowDragOver(1, dragEvent() as never);
    });
  },
  beginDragAndDropOnBody = async function beginDragAndDropOnBody(
    result: NamedDragSetup["result"],
  ): Promise<void> {
    act(() => {
      result.current.beginDrag(1, dragEvent() as never);
    });
    const bodyEvent = dragEvent();
    await act(async () => {
      result.current.handleBodyDrop(bodyEvent as never);
      await Promise.resolve();
    });
    {
      const { preventDefault } = bodyEvent as unknown as {
        preventDefault: ReturnType<typeof vi.fn>;
      };

      expect(preventDefault).toHaveBeenCalled();
    }
  },
  dropOnSecondRow = async function dropOnSecondRow(
    result: NamedDragSetup["result"],
  ): Promise<void> {
    await act(async () => {
      result.current.handleRowDrop(
        2,
        dragEvent({ clientY: 30, currentTarget: rowFor(2) }) as never,
      );
      await Promise.resolve();
    });
  };

type NamedDragSetup = ReturnType<typeof setup>;

describe("useNamedRecordsDrag", () => {
  test("ignores drag-over handlers before a drag and for missing rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = setup();

      act(() => {
        result.current.handleRowDrop(1, dragEvent() as never);
        result.current.handleRowDragOver(1, dragEvent() as never);
        result.current.handleBodyDragOver(dragEvent() as never);
        result.current.handleBodyDrop(dragEvent() as never);
      });

      act(() => {
        result.current.beginDrag(1, dragEvent() as never);
        result.current.handleRowDragOver(MISSING_ROW_ID, dragEvent() as never);
        result.current.leaveRow(1, dragEvent() as never);
      });

      expect(result.current.draggedId).toBe(1);
    });
  });

  test("clones the row as a drag preview and clears it on drag end", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, row, releaseFocusLatch } = setup(),
        event = dragEvent();

      beginRowDragPreview(result, event);

      act(() => {
        result.current.handleRowDragOver(1, event as never);
      });
      leavePreviewRowIntoBody(result, row);

      expect(result.current.dropTarget).toBeUndefined();

      clearDraggedRow(result, releaseFocusLatch);
    });
  });

  test("drops through the body handler and reports reorder failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onReorder = vi.fn(async () => {
          throw new Error("reorder failed");
        }),
        { result, onError } = setup({ onReorder });

      await beginDragAndDropOnBody(result);

      expect(onReorder).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();

      beginDragOverSecondRow(result);
      await dropOnSecondRow(result);

      expect(onReorder).toHaveBeenCalledWith([2, 1]);

      await Promise.resolve();

      expect(onError).toHaveBeenCalledWith("reorder failed");
    });
  });

  test("drops without a reorder callback without throwing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = setup({ onReorder: undefined });

      act(() => {
        result.current.beginDrag(1, dragEvent() as never);
      });
      await act(async () => {
        result.current.handleRowDrop(2, dragEvent() as never);
      });

      expect(result.current.draggedId).toBeUndefined();
    });
  });
});
