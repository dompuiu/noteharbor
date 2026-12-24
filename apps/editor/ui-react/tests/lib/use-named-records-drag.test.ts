import { describe, expect, test } from "vitest";
import { act } from "@testing-library/react";
import dragSupport from "./use-named-records-drag.support";
import runWithSetupModule from "../support/run-with-setup";

const {
    MISSING_ROW_ID,
    beginRowDragPreview,
    clearDraggedRow,
    dragEvent,
    leavePreviewRowIntoBody,
    setup,
    setupTest,
  } = dragSupport,
  exerciseIgnoredDragOver = function exerciseIgnoredDragOver(): void {
    const { result } = setup();

    act(() => {
      result.current.handleRowDrop(1, dragEvent());
      result.current.handleRowDragOver(1, dragEvent());
      result.current.handleBodyDragOver(dragEvent());
      result.current.handleBodyDrop(dragEvent());
    });

    act(() => {
      result.current.beginDrag(1, dragEvent());
      result.current.handleRowDragOver(MISSING_ROW_ID, dragEvent());
      result.current.leaveRow(1, dragEvent());
    });

    expect(result.current.draggedId).toBe(1);
  },
  exerciseDragPreview = function exerciseDragPreview(): void {
    const { result, row, releaseFocusLatch } = setup(),
      event = dragEvent();

    beginRowDragPreview(result, event);

    act(() => {
      result.current.handleRowDragOver(1, event);
    });
    leavePreviewRowIntoBody(result, row);

    expect(result.current.dropTarget).toBeUndefined();

    clearDraggedRow(result, releaseFocusLatch);
  },
  registerIgnoredDragOverTest = function registerIgnoredDragOverTest(): void {
    test("ignores drag-over handlers before a drag and for missing rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseIgnoredDragOver);
    });
  },
  registerDragPreviewTest = function registerDragPreviewTest(): void {
    test("clones the row as a drag preview and clears it on drag end", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseDragPreview);
    });
  };

describe("useNamedRecordsDrag", () => {
  registerIgnoredDragOverTest();
  registerDragPreviewTest();
});
