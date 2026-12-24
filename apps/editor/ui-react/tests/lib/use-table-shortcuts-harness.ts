import { act, renderHook } from "@testing-library/react";
import { expect, vi } from "vitest";
import shortcutsOptions from "./use-table-shortcuts-options";
import useTableShortcuts from "../../src/lib/use-table-shortcuts";

type ShortcutOptions = Parameters<typeof useTableShortcuts>[0];

const { makeOptions } = shortcutsOptions,
  MISSING_NOTE_ID = 99,
  key = function key(
    keyName: string,
    target: LockedEventTarget = document.body,
  ): KeyboardEvent {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: keyName,
    });
    target.dispatchEvent(event);
    return event;
  },
  setupShortcuts = function setupShortcuts(
    overrides: Readonly<Partial<ShortcutOptions>> = {},
  ): ShortcutOptions {
    const options = makeOptions(overrides);
    renderHook(() => {
      useTableShortcuts(options);
    });
    return options;
  },
  pressKeys = function pressKeys(...keyNames: readonly string[]): void {
    act(() => {
      for (const keyName of keyNames) {
        key(keyName);
      }
    });
  },
  armFirstPageSelection = function armFirstPageSelection(
    pageTable: (
      direction: number,
      onAfterFocus?: (noteId: number) => void,
    ) => void,
  ): void {
    const { calls } = vi.mocked(pageTable).mock,
      arm = calls[0]?.[1];

    expect(arm).toBeTypeOf("function");

    arm?.(1);
  },
  assertHomeRowFocused = function assertHomeRowFocused(
    focusRowByNoteId: (
      noteId: number,
      options?: {
        readonly after?: () => void;
        readonly pinToTop?: boolean;
      },
    ) => void,
  ): void {
    const [noteId, focusOptions] =
      vi.mocked(focusRowByNoteId).mock.calls[0] ?? [];

    expect(noteId).toBe(1);
    expect(focusOptions?.after).toBeTypeOf("function");

    focusOptions?.after?.();
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
  },
  shortcutsHarness = {
    MISSING_NOTE_ID,
    armFirstPageSelection,
    assertHomeRowFocused,
    key,
    makeOptions,
    pressKeys,
    setupShortcuts,
    setupTest,
  };

export default shortcutsHarness;
