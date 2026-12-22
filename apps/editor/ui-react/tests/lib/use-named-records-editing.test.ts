import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import useNamedRecordsEditing from "../../src/lib/use-named-records-editing";

interface NamedRecord {
  id: number;
  name: string;
  isDefault: boolean;
  extra?: string;
}

const records: NamedRecord[] = [
    { id: 1, isDefault: true, name: "First" },
    { id: 2, isDefault: false, name: "Second" },
  ],
  setup = function setup(overrides: Record<string, unknown> = {}) {
    const options = {
        confirm: vi.fn(async () => true),
        onCreate: vi.fn(async (name: string) => {
          const returnValue = {
            id: 4,
            isDefault: false,
            name,
          };
          return returnValue;
        }),
        onDelete: vi.fn(async () => {}),
        onSetDefault: vi.fn(async () => {}),
        onUpdate: vi.fn(async () => {}),
        records,
        requestFocus: vi.fn(),
        ...overrides,
      },
      { result, unmount } = renderHook(() =>
        useNamedRecordsEditing(options as never),
      );
    return { options, result, unmount };
  },
  runAsyncAction = async function runAsyncAction(
    action: () => Promise<unknown>,
  ) {
    await act(async () => {
      await action();
    });
  },
  submitDraft = async function submitDraft(
    result: ReturnType<typeof setup>["result"],
    draft: string,
    submit: () => Promise<unknown>,
  ) {
    act(() => result.current.setDraftName(draft));
    await runAsyncAction(submit);
  };

describe("useNamedRecordsEditing validation", () => {
  test("rejects blank row edits and adds", async () => {
    expect.hasAssertions();

    const { result } = setup();

    // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
    act(() => result.current.setDraftName(" ".repeat(3)));
    await act(async () => {
      await result.current.commitEdit(records[0]);
    });

    expect(result.current.error).toBe("A name is required.");

    act(() => result.current.beginAdd());
    await act(async () => {
      await result.current.commitAdd();
    });

    expect(result.current.error).toBe("A name is required.");
  });

  test("cancelling an edit refocuses the row and cancelling add focuses add", () => {
    expect.hasAssertions();

    const { result, options } = setup();

    act(() => result.current.beginEdit(records[0]));
    act(() => result.current.cancelEdit({ refocus: true }));

    expect(options.requestFocus).toHaveBeenCalledWith({ id: 1 });
    expect(result.current.editingId).toBeUndefined();

    act(() => result.current.cancelAdd());

    expect(options.requestFocus).toHaveBeenCalledWith({ add: true });
    expect(result.current.isAdding).toBe(false);
  });

  test("an unchanged name cancels the edit with focus", async () => {
    expect.hasAssertions();

    const { result, options } = setup();
    act(() => result.current.beginEdit(records[0]));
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
        throw new Error("create failed");
      }),
      onDelete: vi.fn(async () => {
        throw new Error("delete failed");
      }),
      onSetDefault: vi.fn(async () => {
        throw new Error("default failed");
      }),
      onUpdate: vi.fn(async () => {
        throw new Error("update failed");
      }),
    });

    await submitDraft(result, "Renamed", () =>
      result.current.commitEdit(records[1]),
    );

    expect(result.current.error).toBe("update failed");

    await submitDraft(result, "New", () => result.current.commitAdd());

    expect(result.current.error).toBe("create failed");

    await runAsyncAction(() => result.current.requestDelete(records[0]));

    expect(result.current.error).toBe("delete failed");

    await runAsyncAction(() => result.current.setDefault(records[1]));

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
      result.current.handleRowKeyDown(
        {
          currentTarget: document.createElement("tr"),
          key: "Enter",
          preventDefault: vi.fn(),
          target: document.createElement("button"),
        } as never,
        records[0],
      );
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
