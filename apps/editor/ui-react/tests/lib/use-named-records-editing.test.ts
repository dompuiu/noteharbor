import { describe, expect, test } from "vitest";
import { act } from "@testing-library/react";
import namedRecordsEditingSupport from "./use-named-records-editing.support";

const { BLANK_INPUT_WIDTH, records, setup } = namedRecordsEditingSupport,
  setupResult = function setupResult(): ReturnType<typeof setup>["result"] {
    return setup().result;
  },
  exerciseBlankEditAndAdd =
    async function exerciseBlankEditAndAdd(): Promise<void> {
      const result = setupResult();
      act(() => {
        result.current.setDraftName(" ".repeat(BLANK_INPUT_WIDTH));
      });
      await act(async () => {
        await result.current.commitEdit(records[0]);
      });

      expect(result.current.error).toBe("A name is required.");

      act(() => {
        result.current.beginAdd();
      });
      await act(async () => {
        await result.current.commitAdd();
      });

      expect(result.current.error).toBe("A name is required.");
    },
  exerciseCancelledEditFocus = function exerciseCancelledEditFocus(): void {
    const { result, options } = setup();

    act(() => {
      result.current.beginEdit(records[0]);
    });
    act(() => {
      result.current.cancelEdit({ refocus: true });
    });

    expect(options.requestFocus).toHaveBeenCalledWith({ id: 1 });
    expect(result.current.editingId).toBeUndefined();

    act(() => {
      result.current.cancelAdd();
    });

    expect(options.requestFocus).toHaveBeenCalledWith({ add: true });
    expect(result.current.isAdding).toBe(false);
  },
  exerciseUnchangedNameCancel =
    async function exerciseUnchangedNameCancel(): Promise<void> {
      const { result, options } = setup();
      act(() => {
        result.current.beginEdit(records[0]);
      });
      await act(async () => {
        await result.current.commitEdit(records[0]);
      });

      expect(options.onUpdate).not.toHaveBeenCalled();
      expect(options.requestFocus).toHaveBeenCalledWith({ id: 1 });
    };

describe("useNamedRecordsEditing validation", () => {
  test("rejects blank row edits and adds", async () => {
    expect.hasAssertions();

    await exerciseBlankEditAndAdd();
  });

  test("cancelling an edit refocuses the row and cancelling add focuses add", () => {
    expect.hasAssertions();

    exerciseCancelledEditFocus();
  });

  test("an unchanged name cancels the edit with focus", async () => {
    expect.hasAssertions();

    await exerciseUnchangedNameCancel();
  });
});
