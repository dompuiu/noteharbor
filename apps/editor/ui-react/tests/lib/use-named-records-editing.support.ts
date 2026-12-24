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

interface SetupOptions {
  readonly confirm: Mock<() => Promise<boolean>>;
  readonly onCreate: Mock<
    (name: string) => Promise<{ id: number; isDefault: boolean; name: string }>
  >;
  readonly onDelete: Mock<() => Promise<void>>;
  readonly onSetDefault: Mock<() => Promise<void>>;
  readonly onUpdate: Mock<() => Promise<void>>;
  readonly records: NamedRecord[];
  readonly requestFocus: Mock;
}

interface EditingResult {
  readonly current: {
    readonly beginAdd: () => void;
    readonly beginEdit: (record: NamedRecord) => void;
    readonly busyId: number | undefined;
    readonly cancelAdd: () => void;
    readonly cancelEdit: ({ refocus }?: { readonly refocus?: boolean }) => void;
    readonly commitAdd: () => Promise<void>;
    readonly commitEdit: (record: NamedRecord) => Promise<void>;
    readonly draftName: string;
    readonly editingId: number | undefined;
    readonly error: string;
    readonly handleAddKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    readonly handleEditKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      record: NamedRecord,
    ) => void;
    readonly handleRowKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
      record: NamedRecord,
    ) => void;
    readonly isAdding: boolean;
    readonly requestDelete: (record: NamedRecord) => Promise<void>;
    readonly saving: boolean;
    readonly setDefault: (record: NamedRecord) => Promise<void>;
    readonly setDraftName: Dispatch<SetStateAction<string>>;
    readonly setError: Dispatch<SetStateAction<string>>;
  };
}

interface SetupResult {
  readonly options: SetupOptions;
  readonly result: EditingResult;
  readonly unmount: () => void;
}

const BLANK_INPUT_WIDTH = 3,
  records: NamedRecord[] = [
    { id: 1, isDefault: true, name: "First" },
    { id: 2, isDefault: false, name: "Second" },
  ],
  makeCreateMock = function makeCreateMock(): Mock<
    (name: string) => Promise<{ id: number; isDefault: boolean; name: string }>
  > {
    return vi.fn(async (name: string) => {
      await Promise.resolve();
      const returnValue = {
        id: 4,
        isDefault: false,
        name,
      };
      return returnValue;
    });
  },
  makeConfirmMock = function makeConfirmMock(): Mock<() => Promise<boolean>> {
    return vi.fn(async () => {
      await Promise.resolve();
      return true;
    });
  },
  makeOptions = function makeOptions(
    overrides: Readonly<Record<string, unknown>>,
  ): SetupOptions {
    return {
      confirm: makeConfirmMock(),
      onCreate: makeCreateMock(),
      onDelete: vi.fn(),
      onSetDefault: vi.fn(),
      onUpdate: vi.fn(),
      records,
      requestFocus: vi.fn(),
      ...overrides,
    };
  },
  setup = function setup(
    overrides: Readonly<Record<string, unknown>> = {},
  ): SetupResult {
    const options = makeOptions(overrides),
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
