import type { Dispatch, SetStateAction } from "react";
import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import useNamedRecordsEditing from "../../src/lib/use-named-records-editing";

interface NamedRecord {
  readonly id: number;
  readonly name: string;
  readonly isDefault: boolean;
  readonly extra?: string;
}

const BLANK_INPUT_WIDTH = 3,
  records: NamedRecord[] = [
    { id: 1, isDefault: true, name: "First" },
    { id: 2, isDefault: false, name: "Second" },
  ],
  setup = function setup(overrides: Readonly<Record<string, unknown>> = {}): {
    options: {
      confirm: Mock<() => Promise<boolean>>;
      onCreate: Mock<
        (
          name: string,
        ) => Promise<{ id: number; isDefault: boolean; name: string }>
      >;
      onDelete: Mock<() => Promise<void>>;
      onSetDefault: Mock<() => Promise<void>>;
      onUpdate: Mock<() => Promise<void>>;
      records: NamedRecord[];
      requestFocus: Mock;
    };
    result: {
      current: {
        beginAdd: () => void;
        beginEdit: (record: NamedRecord) => void;
        busyId: number | undefined;
        cancelAdd: () => void;
        cancelEdit: ({ refocus }?: { readonly refocus?: boolean }) => void;
        commitAdd: () => Promise<void>;
        commitEdit: (record: NamedRecord) => Promise<void>;
        draftName: string;
        editingId: number | undefined;
        error: string;
        handleAddKeyDown: (
          event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
        ) => void;
        handleEditKeyDown: (
          event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
          record: NamedRecord,
        ) => void;
        handleRowKeyDown: (
          event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
          record: NamedRecord,
        ) => void;
        isAdding: boolean;
        requestDelete: (record: NamedRecord) => Promise<void>;
        saving: boolean;
        setDefault: (record: NamedRecord) => Promise<void>;
        setDraftName: Dispatch<SetStateAction<string>>;
        setError: Dispatch<SetStateAction<string>>;
      };
    };
    unmount: () => void;
  } {
    const options = {
        confirm: vi.fn(async () => {
          await Promise.resolve();
          return true;
        }),
        onCreate: vi.fn(async (name: string) => {
          await Promise.resolve();
          const returnValue = {
            id: 4,
            isDefault: false,
            name,
          };
          return returnValue;
        }),
        onDelete: vi.fn(),
        onSetDefault: vi.fn(),
        onUpdate: vi.fn(),
        records,
        requestFocus: vi.fn(),
        ...overrides,
      },
      { result, unmount } = renderHook(() => useNamedRecordsEditing(options));
    return { options, result, unmount };
  },
  runAsyncAction = async function runAsyncAction(
    action: () => Promise<unknown>,
  ): Promise<void> {
    await act(async () => {
      await action();
    });
  },
  submitDraft = async function submitDraft(
    result: {
      readonly current: { readonly setDraftName: (value: string) => void };
    },
    draft: string,
    submit: () => Promise<unknown>,
  ): Promise<void> {
    act(() => {
      result.current.setDraftName(draft);
    });
    await runAsyncAction(submit);
  };

describe("useNamedRecordsEditing validation", () => {
  test("rejects blank row edits and adds", async () => {
    expect.hasAssertions();

    const { result } = setup();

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
  });

  test("cancelling an edit refocuses the row and cancelling add focuses add", () => {
    expect.hasAssertions();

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
  });

  test("an unchanged name cancels the edit with focus", async () => {
    expect.hasAssertions();

    const { result, options } = setup();
    act(() => {
      result.current.beginEdit(records[0]);
    });
    await act(async () => {
      await result.current.commitEdit(records[0]);
    });

    expect(options.onUpdate).not.toHaveBeenCalled();
    expect(options.requestFocus).toHaveBeenCalledWith({ id: 1 });
  });
});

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
