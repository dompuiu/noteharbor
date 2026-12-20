import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { useNamedRecordsEditing } from "./useNamedRecordsEditing";

interface NamedRecord {
  id: number;
  name: string;
  isDefault: boolean;
  extra?: string;
}

const records: NamedRecord[] = [
    { id: 1, name: "First", isDefault: true },
    { id: 2, name: "Second", isDefault: false },
  ],
  setup = function setup(overrides: Record<string, unknown> = {}) {
    const options = {
        confirm: vi.fn(async () => true),
        onCreate: vi.fn(async (name: string) => ({
          id: 4,
          name,
          isDefault: false,
        })),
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
    return { result, options, unmount };
  };

describe("useNamedRecordsEditing validation", () => {
  test("rejects blank row edits and adds", async () => {
    expect.hasAssertions();

    const { result } = setup();

    act(() => result.current.setDraftName("   "));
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
    expect(result.current.editingId).toBeNull();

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
      onUpdate: vi.fn(async () => {
        throw new Error("update failed");
      }),
      onCreate: vi.fn(async () => {
        throw new Error("create failed");
      }),
      onDelete: vi.fn(async () => {
        throw new Error("delete failed");
      }),
      onSetDefault: vi.fn(async () => {
        throw new Error("default failed");
      }),
    });

    act(() => result.current.setDraftName("Renamed"));
    await act(async () => {
      await result.current.commitEdit(records[1]);
    });

    expect(result.current.error).toBe("update failed");

    act(() => result.current.setDraftName("New"));
    await act(async () => {
      await result.current.commitAdd();
    });

    expect(result.current.error).toBe("create failed");

    await act(async () => {
      await result.current.requestDelete(records[0]);
    });

    expect(result.current.error).toBe("delete failed");

    await act(async () => {
      await result.current.setDefault(records[1]);
    });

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
          key: "Enter",
          target: document.createElement("button"),
          currentTarget: document.createElement("tr"),
          preventDefault: vi.fn(),
        } as never,
        records[0],
      );
    });

    expect(result.current.editingId).toBeNull();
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
