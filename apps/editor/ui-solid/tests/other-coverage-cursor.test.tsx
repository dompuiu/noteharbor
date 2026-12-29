/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, eslint/sort-imports, eslint/one-var, eslint/max-statements, vitest/padding-around-all -- Cursor branch test drives a real row element and focus state. */
import { describe, expect, test, vi } from "vitest";
import { renderHook } from "@solidjs/testing-library";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";
import useTableCursor from "../src/lib/use-table-cursor";

vi.mock("../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./support/solid-virtualizer");
  return { default: virtualizerModule.default };
});

const { makeNote } = fixturesModule,
  { flushStagedWrites } = solidHarness;

describe("table cursor row registration", () => {
  test("refocuses a registered row when the active element fell back to body", () => {
    expect.hasAssertions();
    const notes = [makeNote({ display_order: 1, id: 1 })],
      hook = renderHook(() => useTableCursor({ rows: () => notes }));
    flushStagedWrites();
    const row = document.createElement("tr");
    row.tabIndex = 0;
    document.body.append(row);
    hook.result.registerRowElement(1, row);
    hook.result.focusRowByNoteId(1);
    flushStagedWrites();
    expect(document.activeElement).toBe(row);
    row.blur();
    expect(document.activeElement).toBe(document.body);
    hook.result.registerRowElement(1, row);
    expect(document.activeElement).toBe(row);
    row.remove();
    hook.cleanup();
  });
});
