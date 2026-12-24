import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import dragSupport from "./use-named-records-drag.support";
import runWithSetupModule from "../support/run-with-setup";

const {
    beginDragAndDropOnBody,
    beginDragOverSecondRow,
    dragEvent,
    dropOnSecondRow,
    setup,
    setupTest,
  } = dragSupport,
  exerciseBodyDropFailure =
    async function exerciseBodyDropFailure(): Promise<void> {
      const onReorder = vi.fn(() => {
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
    },
  registerBodyDropFailureTest = function registerBodyDropFailureTest(): void {
    test("drops through the body handler and reports reorder failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseBodyDropFailure);
    });
  },
  registerMissingReorderTest = function registerMissingReorderTest(): void {
    test("drops without a reorder callback without throwing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = setup({ onReorder: undefined });

        act(() => {
          result.current.beginDrag(1, dragEvent());
        });
        act(() => {
          result.current.handleRowDrop(2, dragEvent());
        });

        expect(result.current.draggedId).toBeUndefined();
      });
    });
  };

describe("useNamedRecordsDrag", () => {
  registerBodyDropFailureTest();
  registerMissingReorderTest();
});
