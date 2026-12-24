import { describe, expect, test, vi } from "vitest";
import moveRevealSupport from "./notes-table.move-reveal.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

var {
    flushFrame,
    moveSelectedNotesToOtherCollection,
    renderTableWithSourceMetrics,
    setupTest,
    waitForDestinationScroll,
    waitForMovedRowFocus,
  } = moveRevealSupport,
  movedNotesScrolledView =
    async function movedNotesScrolledView(): Promise<void> {
      const user = userEvent.setup(),
        container = await renderTableWithSourceMetrics();

      // Move two neighbouring rows to the end of a list that is longer than the
      // Window, so the reveal cannot be satisfied without scrolling.
      await moveSelectedNotesToOtherCollection(user);

      // The fresh table opened at the top, and the moved notes sit at the end
      // Of the destination: the reveal has to scroll down to them (a real
      // Browser clamps that request to the last screen of rows).
      await waitForDestinationScroll(container);
      await flushFrame();
      await waitForMovedRowFocus();

      expect(screen.getByText("NOTE-4")).toBeInTheDocument();
    };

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
  test("the moved notes are scrolled into view and the first one takes focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, movedNotesScrolledView);
  });
});
