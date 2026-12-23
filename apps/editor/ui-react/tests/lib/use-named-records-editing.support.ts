import type { Dispatch, SetStateAction } from "react";
import { type Mock, vi } from "vitest";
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
  },
  support = {
    BLANK_INPUT_WIDTH,
    records,
    runAsyncAction,
    setup,
    submitDraft,
  };

export default support;
