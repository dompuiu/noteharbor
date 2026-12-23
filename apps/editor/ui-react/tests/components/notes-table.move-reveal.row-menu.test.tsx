import { describe, expect, test, vi } from "vitest";
import moveRevealSupport from "./notes-table.move-reveal.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
  flushFrame,
  moveNoteViaRowMenuToOtherCollection,
  renderTableWithSourceMetrics,
  setupTest,
  waitForDestinationScroll,
  waitForMovedRowFocus,
} = moveRevealSupport;

const { rowHeight } = vi.hoisted(() => ({ rowHeight: 45 }));

// The reveal only matters with real windowing: a moved note outside the
// Rendered window has to be scrolled in before it can take focus.
vi.mock("../../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("../support/windowed-virtualizer");

  return {
    default: makeWindowedVirtualizer({ overscan: 5, rowHeight }),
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
      moveNotes: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

describe("arriving in the destination collection after a move", () => {
  test("a single note from the row menu lands in view and takes focus too", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        container = await renderTableWithSourceMetrics();

      await moveNoteViaRowMenuToOtherCollection(user);
      await waitForDestinationScroll(container);
      await flushFrame();
      await waitForMovedRowFocus();
    });
  });
});
