import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import namedRecordsEditingSupport from "./use-named-records-editing.support";

const { records, runAsyncAction, setup, submitDraft } =
  namedRecordsEditingSupport;

describe("useNamedRecordsEditing failures and guards", () => {
  test("reports update, create, delete, and default failures", async () => {
    expect.hasAssertions();

    const { result } = setup({
      onCreate: vi.fn(async () => {
        await Promise.resolve();
        throw new Error("create failed");
      }),
      onDelete: vi.fn(async () => {
        await Promise.resolve();
        throw new Error("delete failed");
      }),
      onSetDefault: vi.fn(async () => {
        await Promise.resolve();
        throw new Error("default failed");
      }),
      onUpdate: vi.fn(async () => {
        await Promise.resolve();
        throw new Error("update failed");
      }),
    });

    await submitDraft(result, "Renamed", async () =>
      result.current.commitEdit(records[1]),
    );

    expect(result.current.error).toBe("update failed");

    await submitDraft(result, "New", async () => result.current.commitAdd());

    expect(result.current.error).toBe("create failed");

    await runAsyncAction(async () => result.current.requestDelete(records[0]));

    expect(result.current.error).toBe("delete failed");

    await runAsyncAction(async () => result.current.setDefault(records[1]));

    expect(result.current.error).toBe("default failed");
  });

  test("ignores deleting a default record and keyboard events from inner controls", async () => {
    expect.hasAssertions();

    const { result, options } = setup();

    await act(async () => {
      await result.current.requestDelete(records[0]);
      await result.current.setDefault(records[0]);
    });

    expect(options.onSetDefault).not.toHaveBeenCalled();

    act(() => {
      const currentTarget = document.createElement("tr"),
        target = document.createElement("button"),
        preventDefault = vi.fn((): void => {}),
        stopPropagation = vi.fn((): void => {}),
        nativeEvent: LockedDOMKeyboardEvent = {
          altKey: false,
          bubbles: true,
          cancelable: true,
          code: "",
          ctrlKey: false,
          currentTarget,
          defaultPrevented: false,
          getModifierState: () => false,
          key: "Enter",
          metaKey: false,
          preventDefault,
          repeat: false,
          shiftKey: false,
          stopPropagation,
          target,
          timeStamp: 0,
          type: "keydown",
        },
        event: LockedReactKeyboardEvent<LockedHTMLTableRowElement> = {
          altKey: false,
          bubbles: true,
          cancelable: true,
          charCode: 0,
          code: "",
          ctrlKey: false,
          currentTarget,
          defaultPrevented: false,
          detail: 0,
          eventPhase: 0,
          getModifierState: () => false,
          isDefaultPrevented: () => false,
          isPropagationStopped: () => false,
          isTrusted: false,
          key: "Enter",
          keyCode: 0,
          locale: "",
          location: 0,
          metaKey: false,
          nativeEvent,
          persist: () => {},
          preventDefault,
          repeat: false,
          shiftKey: false,
          stopPropagation,
          target,
          timeStamp: 0,
          type: "keydown",
          which: 0,
        };
      result.current.handleRowKeyDown(event, records[0]);
    });

    expect(result.current.editingId).toBeUndefined();
  });

  test("deletes with focus on the neighbour or anchor", async () => {
    expect.hasAssertions();

    const { result, options } = setup();

    await act(async () => {
      await result.current.requestDelete(records[0]);
    });

    expect(options.requestFocus).toHaveBeenCalledWith({ id: 2 });

    await act(async () => {
      await result.current.requestDelete(records[1]);
    });

    expect(options.requestFocus).toHaveBeenCalledWith({ anchor: true });
  });
});
