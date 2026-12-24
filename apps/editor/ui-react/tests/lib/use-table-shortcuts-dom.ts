import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { expect } from "vitest";
import fixturesModule from "../support/fixtures";
import shortcutsHarnessModule from "./use-table-shortcuts-harness";
import useTableShortcuts from "../../src/lib/use-table-shortcuts";

const { MISSING_NOTE_ID, key, makeOptions } = shortcutsHarnessModule,
  { makeNote } = fixturesModule,
  setupSelectionEscapeTargets = function setupSelectionEscapeTargets(): {
    input: HTMLInputElement;
    unrelated: HTMLDivElement;
  } {
    const input = document.createElement("input"),
      row = document.createElement("tr"),
      unrelated = document.createElement("div");
    row.setAttribute("class", "table-row-link");
    row.append(input);
    document.body.append(row, unrelated);
    return { input, unrelated };
  },
  assertSelectionEscapeIgnored = function assertSelectionEscapeIgnored(
    clearSelection: () => void,
    target: LockedEventTarget,
  ): void {
    act(() => {
      key("Escape", target);
    });

    expect(clearSelection).not.toHaveBeenCalled();
  },
  setupTableHeaderInput = function setupTableHeaderInput(): HTMLInputElement {
    const table = document.createElement("table"),
      thead = document.createElement("thead"),
      input = document.createElement("input");
    thead.append(input);
    table.append(thead);
    document.body.append(table);
    return input;
  },
  pressEscape = function pressEscape(target: LockedEventTarget): void {
    act(() => {
      key("Escape", target);
    });
  },
  createKeyboardRow = function createKeyboardRow(): HTMLTableRowElement {
    const row = document.createElement("tr");
    row.tabIndex = 0;
    row.setAttribute("class", "table-row-link");
    document.body.append(row);
    return row;
  },
  primeRowShortcuts = function primeRowShortcuts(
    openSlideshow: (noteId?: number) => void,
    row: LockedHTMLTableRowElement,
  ): void {
    row.focus();
    act(() => {
      key("o", row);
    });

    expect(openSlideshow).not.toHaveBeenCalled();

    act(() => {
      key("d", row);
      key("c", row);
    });
  },
  verifyRowDeleteAndCopyShortcuts = function verifyRowDeleteAndCopyShortcuts(
    {
      handleCopyNoteDetails,
      handleDeleteNote,
      openSlideshow,
    }: {
      readonly handleCopyNoteDetails: (note: DomainTypes.Note) => void;
      readonly handleDeleteNote: (noteId: number) => Promise<boolean>;
      readonly openSlideshow: (noteId?: number) => void;
    },
    row: LockedHTMLTableRowElement,
  ): void {
    primeRowShortcuts(openSlideshow, row);

    expect(handleDeleteNote).toHaveBeenCalledWith(1);
    expect(handleCopyNoteDetails).toHaveBeenCalledWith(makeNote({ id: 1 }));
  },
  verifyMissingNoteShortcutIgnored = function verifyMissingNoteShortcutIgnored(
    row: LockedHTMLTableRowElement,
  ): void {
    const options = makeOptions({
        focusedRowIdRef: { current: MISSING_NOTE_ID },
        orderedNotes: [makeNote({ id: 2 })],
        rowElementMapRef: { current: new Map([[MISSING_NOTE_ID, row]]) },
      }),
      { unmount } = renderHook(() => {
        useTableShortcuts(options);
      });
    row.focus();
    act(() => {
      key("e", row);
    });

    expect(options.openEditor).not.toHaveBeenCalled();

    unmount();
  },
  shortcutsDom = {
    assertSelectionEscapeIgnored,
    createKeyboardRow,
    pressEscape,
    setupSelectionEscapeTargets,
    setupTableHeaderInput,
    verifyMissingNoteShortcutIgnored,
    verifyRowDeleteAndCopyShortcuts,
  };

export default shortcutsDom;
