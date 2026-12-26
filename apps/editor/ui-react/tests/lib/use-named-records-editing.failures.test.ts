import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import namedRecordsEditingSupport from "./use-named-records-editing.support";

const { records, runAsyncAction, setup, submitDraft } =
    namedRecordsEditingSupport,
  keyboardRowTarget = document.createElement("tr"),
  keyboardButtonTarget = document.createElement("button"),
  keyboardPreventDefault = vi.fn<() => void>(),
  keyboardStopPropagation = vi.fn<() => void>(),
  nativeKeyboardDefaults: LockedDOMKeyboardEvent = {
    altKey: false,
    bubbles: true,
    cancelable: true,
    code: "",
    ctrlKey: false,
    currentTarget: keyboardRowTarget,
    defaultPrevented: false,
    getModifierState: (): boolean => false,
    key: "Enter",
    metaKey: false,
    preventDefault: keyboardPreventDefault,
    repeat: false,
    shiftKey: false,
    stopPropagation: keyboardStopPropagation,
    target: keyboardButtonTarget,
    timeStamp: 0,
    type: "keydown",
  },
  reactKeyboardDefaults: Omit<
    LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
    "nativeEvent"
  > = {
    altKey: false,
    bubbles: true,
    cancelable: true,
    charCode: 0,
    code: "",
    ctrlKey: false,
    currentTarget: keyboardRowTarget,
    defaultPrevented: false,
    detail: 0,
    eventPhase: 0,
    getModifierState: (): boolean => false,
    isDefaultPrevented: (): boolean => false,
    isPropagationStopped: (): boolean => false,
    isTrusted: false,
    key: "Enter",
    keyCode: 0,
    locale: "",
    location: 0,
    metaKey: false,
    persist: (): void => undefined,
    preventDefault: keyboardPreventDefault,
    repeat: false,
    shiftKey: false,
    stopPropagation: keyboardStopPropagation,
    target: keyboardButtonTarget,
    timeStamp: 0,
    type: "keydown",
    which: 0,
  },
  makeRowKeyDownEvent =
    function makeRowKeyDownEvent(): LockedReactKeyboardEvent<LockedHTMLTableRowElement> {
      const nativeEvent: LockedDOMKeyboardEvent = { ...nativeKeyboardDefaults },
        returnValue = { ...reactKeyboardDefaults, nativeEvent };
      return returnValue;
    },
  makeFailingAsync = function makeFailingAsync(
    message: string,
  ): () => Promise<never> {
    return vi.fn(async () => {
      await Promise.resolve();
      throw new Error(message);
    });
  },
  exerciseUpdateAndCreateFailures =
    async function exerciseUpdateAndCreateFailures(): Promise<void> {
      const { result } = setup({
        onCreate: makeFailingAsync("create failed"),
        onUpdate: makeFailingAsync("update failed"),
      });

      await submitDraft(result, "Renamed", async () =>
        result.current.commitEdit(records[1]),
      );

      expect(result.current.error).toBe("update failed");

      await submitDraft(result, "New", async () => result.current.commitAdd());

      expect(result.current.error).toBe("create failed");
    },
  exerciseDeleteAndDefaultFailures =
    async function exerciseDeleteAndDefaultFailures(): Promise<void> {
      const { result } = setup({
        onDelete: makeFailingAsync("delete failed"),
        onSetDefault: makeFailingAsync("default failed"),
      });

      await runAsyncAction(async () =>
        result.current.requestDelete(records[0]),
      );

      expect(result.current.error).toBe("delete failed");

      await runAsyncAction(async () => result.current.setDefault(records[1]));

      expect(result.current.error).toBe("default failed");
    },
  exerciseInnerControlKeyGuard =
    async function exerciseInnerControlKeyGuard(): Promise<void> {
      const { result, options } = setup();

      await act(async () => {
        await result.current.requestDelete(records[0]);
        await result.current.setDefault(records[0]);
      });

      expect(options.onSetDefault).not.toHaveBeenCalled();

      act(() => {
        result.current.handleRowKeyDown(makeRowKeyDownEvent(), records[0]);
      });

      expect(result.current.editingId).toBeUndefined();
    },
  exerciseDeleteFocus = async function exerciseDeleteFocus(): Promise<void> {
    const { result, options } = setup();

    await act(async () => {
      await result.current.requestDelete(records[0]);
    });

    expect(options.requestFocus).toHaveBeenCalledWith({ id: 2 });

    await act(async () => {
      await result.current.requestDelete(records[1]);
    });

    expect(options.requestFocus).toHaveBeenCalledWith({ anchor: true });
  },
  registerFailureReportingTest = function registerFailureReportingTest(): void {
    test("reports update, create, delete, and default failures", async () => {
      expect.hasAssertions();

      await exerciseUpdateAndCreateFailures();
      await exerciseDeleteAndDefaultFailures();
    });
  },
  registerGuardTest = function registerGuardTest(): void {
    test("ignores deleting a default record and keyboard events from inner controls", async () => {
      expect.hasAssertions();

      await exerciseInnerControlKeyGuard();
    });
  },
  registerDeleteFocusTest = function registerDeleteFocusTest(): void {
    test("deletes with focus on the neighbour or anchor", async () => {
      expect.hasAssertions();

      await exerciseDeleteFocus();
    });
  };

describe("useNamedRecordsEditing failures and guards", () => {
  registerFailureReportingTest();
  registerGuardTest();
  registerDeleteFocusTest();
});
