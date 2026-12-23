import { describe, expect, test, vi } from "vitest";
import type { ComponentType } from "react";
import type DomainTypes from "../../src/types/domain";
import moveToastSupport from "./notes-table.move-toast.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// The move toast used to be table state, so showing or dismissing it re-rendered
// The whole Table screen. It now owns its message and its timer, and this suite
// Keeps it that way: the toast's own lifecycle must not reach the table.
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

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => {
        collections: { id: number; is_default: number; name: string }[];
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; is_default: number; name: string }[];
        } => {
          const returnValue = {
            collections: [
              { id: 1, is_default: 1, name: "Test" },
              { id: 2, is_default: 0, name: "Other" },
            ],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

const {
  expectMovedToast,
  expectToastDismissalLeavesTableQuiet,
  openNoteMoveEditor,
  renderTable,
  resetTableRenderBudget,
  selectOtherCollection,
  settleTable,
  setupTest,
} = moveToastSupport;

describe("moving a note to another collection", () => {
  test("the toast shows the destination and dismisses without touching the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();

      await openNoteMoveEditor(user, container);

      // The Collection field is the select that starts on this collection.
      expect(screen.getByDisplayValue("Test")).toBeInTheDocument();

      await selectOtherCollection(user);
      await expectMovedToast();
      await settleTable();
      resetTableRenderBudget();
      expectToastDismissalLeavesTableQuiet();
    });
  });
});
