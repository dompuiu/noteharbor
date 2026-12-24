import { act, renderHook } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import shortcutsDomModule from "./use-table-shortcuts-dom";
import shortcutsHarnessModule from "./use-table-shortcuts-harness";
import useTableShortcuts from "../../src/lib/use-table-shortcuts";

const { key, makeOptions, setupShortcuts, setupTest } = shortcutsHarnessModule,
  {
    createKeyboardRow,
    verifyMissingNoteShortcutIgnored,
    verifyRowDeleteAndCopyShortcuts,
  } = shortcutsDomModule,
  verifyEscapeCancelsAnInlineRenameWhile =
    function verifyEscapeCancelsAnInlineRenameWhile(): void {
      const options = makeOptions({
        renamingCollection: true,
        savingCollectionRename: false,
      });
      renderHook(() => {
        useTableShortcuts(options);
      });

      act(() => {
        key("Escape");
      });

      expect(options.cancelCollectionRename).toHaveBeenCalled();
    },
  setupBulkBarTarget = function setupBulkBarTarget(): {
    readonly shell: HTMLDivElement;
    readonly target: HTMLButtonElement;
  } {
    const shell = document.createElement("div"),
      target = document.createElement("button");
    shell.append(target);
    document.body.append(shell);
    return { shell, target };
  },
  verifyTabDoesNothingWhenTheBulk =
    function verifyTabDoesNothingWhenTheBulk(): void {
      const { shell, target } = setupBulkBarTarget(),
        options = makeOptions({
          bulkBarRef: { current: document.createElement("div") },
          selectedIdsRef: { current: [1] },
          selectionTabArmedRef: { current: true },
          tableShellRef: { current: shell },
        });
      renderHook(() => {
        useTableShortcuts(options);
      });

      act(() => {
        key("Tab", target);
      });

      expect(options.selectionTabArmedRef.current).toBe(true);
    },
  verifyRowShortcutsIgnoreMissingMenuHandles =
    function verifyRowShortcutsIgnoreMissingMenuHandles(): void {
      const row = createKeyboardRow(),
        options = setupShortcuts({
          focusedRowIdRef: { current: 1 },
          rowElementMapRef: { current: new Map([[1, row]]) },
        });

      verifyRowDeleteAndCopyShortcuts(
        {
          handleCopyNoteDetails: options.handleCopyNoteDetails,
          handleDeleteNote: options.handleDeleteNote,
          openSlideshow: options.openSlideshow,
        },
        row,
      );
      verifyMissingNoteShortcutIgnored(row);
    };

describe("useTableShortcuts collection and row shortcuts 1", () => {
  test("escape cancels an inline rename while not saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyEscapeCancelsAnInlineRenameWhile);
  });

  test("tab does nothing when the bulk bar has no focusable item", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyTabDoesNothingWhenTheBulk);
  });
});

describe("useTableShortcuts collection and row shortcuts 2", () => {
  test("row shortcuts ignore missing menu handles and missing notes, and run delete and copy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(
      setupTest,
      verifyRowShortcutsIgnoreMissingMenuHandles,
    );
  });
});
