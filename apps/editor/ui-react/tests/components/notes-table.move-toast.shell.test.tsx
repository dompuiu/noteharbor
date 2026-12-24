import { describe, expect, test, vi } from "vitest";
import type { ComponentType } from "react";
import type DomainTypes from "../../src/types/domain";
import moveToastSupport from "./notes-table.move-toast.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("../support/windowed-virtualizer");

  return {
    default: makeWindowedVirtualizer({ overscan: 5, rowHeight: 45 }),
  };
});

vi.mock("../../src/components/note-row", async (importOriginal) => {
  const actual = await importOriginal<{
      default: ComponentType<{ note: DomainTypes.Note }>;
    }>(),
    {
      default: { trackNoteRows },
    } = await import("../support/note-row-render-counter");

  return {
    default: trackNoteRows(actual.default),
  };
});

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      scrapeTimeoutMessage: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/collections", async () => {
  const { default: collectionsModule } =
    await import("./notes-table.collections-mock");
  return collectionsModule;
});

const {
    expectMovedToast,
    expectToastDismissalLeavesTableQuiet,
    openNoteMoveEditor,
    renderTable,
    resetTableRenderBudget,
    selectOtherCollection,
    settleTable,
    setupTest,
  } = moveToastSupport,
  underShellSHost = async function underShellSHost(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable({ shellHost: true });

    await openNoteMoveEditor(user, container);
    await selectOtherCollection(user);

    // One card: findByRole refuses a second. The shell's host replaced the
    // Table's local one.
    await expectMovedToast();

    // The production path keeps the same promise as the local host: showing
    // And dismissing the message never commits the table.
    await settleTable();
    resetTableRenderBudget();
    expectToastDismissalLeavesTableQuiet();
  };

describe("moving a note to another collection", () => {
  test("under the shell's host the table raises no second toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, underShellSHost);
  });
});
