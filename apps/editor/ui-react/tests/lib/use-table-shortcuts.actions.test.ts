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
  } = shortcutsDomModule;

describe("useTableShortcuts collection and row shortcuts", () => {
  test("escape cancels an inline rename while not saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("tab does nothing when the bulk bar has no focusable item", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const shell = document.createElement("div"),
        target = document.createElement("button");
      shell.append(target);
      document.body.append(shell);
      {
        const options = makeOptions({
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
      }
    });
  });

  test("row shortcuts ignore missing menu handles and missing notes, and run delete and copy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });
});
