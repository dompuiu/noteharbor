import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import shortcutsDomModule from "./use-table-shortcuts-dom";
import shortcutsHarnessModule from "./use-table-shortcuts-harness";

const {
    armFirstPageSelection,
    assertHomeRowFocused,
    pressKeys,
    setupShortcuts,
    setupTest,
  } = shortcutsHarnessModule,
  {
    assertSelectionEscapeIgnored,
    pressEscape,
    setupSelectionEscapeTargets,
    setupTableHeaderInput,
  } = shortcutsDomModule,
  verifyPagesAndJumps = function verifyPagesAndJumps(): void {
    const options = setupShortcuts({
      selectedIdsRef: { current: [1] },
    });

    pressKeys("PageDown", "PageUp");

    expect(vi.mocked(options.pageTable).mock.calls).toStrictEqual([
      [1, expect.any(Function)],
      [-1, expect.any(Function)],
    ]);

    armFirstPageSelection(options.pageTable);

    expect(options.selectionTabArmedRef.current).toBe(true);

    pressKeys("Home", "End");

    assertHomeRowFocused(options.focusRowByNoteId);
  },
  verifySelectionEscapes = function verifySelectionEscapes(): void {
    const { input, unrelated } = setupSelectionEscapeTargets(),
      options = setupShortcuts({
        selectedIdsRef: { current: [1] },
      });

    assertSelectionEscapeIgnored(options.clearSelection, input);
    assertSelectionEscapeIgnored(options.clearSelection, unrelated);
  },
  verifyHeaderEscape = function verifyHeaderEscape(): void {
    const input = setupTableHeaderInput(),
      options = setupShortcuts({ orderedNotes: [] });

    pressEscape(input);

    expect(options.focusTableAnchor).toHaveBeenCalled();
    expect(options.clearRowCursor).toHaveBeenCalled();
  };

describe("useTableShortcuts row navigation and selection escapes", () => {
  test("pages and jumps to the first and last row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyPagesAndJumps);
  });

  test("selection Escape ignores editable fields and unrelated elements", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifySelectionEscapes);
  });

  test("header Escape falls back to the anchor without rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyHeaderEscape);
  });
});
