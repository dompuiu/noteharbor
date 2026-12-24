import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import dragSupportModule from "./notes-table.reorder.drag-support";
import feedbackSupportModule from "./notes-table.reorder.feedback-support";
import reorderSupportModule from "./notes-table.reorder.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.reorder.virtualizer");

  return virtualizerModule;
});

const {
    THIRD_NOTE_ID,
    renderTable,
    reorderNotes,
    requireElement,
    rowFor,
    setupTest,
    testState,
  } = reorderSupportModule,
  {
    boundsForElement,
    dispatchDrag,
    dragHandleToTarget,
    hoverGapDragSequence,
    makeDataTransfer,
    verifyRailDragDoesNotScroll,
  } = dragSupportModule,
  {
    expectDragPreview,
    expectDragPreviewImage,
    expectRowLabelsContain,
    expectSaveErrorShown,
  } = feedbackSupportModule,
  tabbingRowSkipsPointer =
    async function tabbingRowSkipsPointer(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByLabelText("Reorder AAAA");
      {
        const row = rowFor(container, "AAAA");
        act(() => {
          row.focus();
        });
      }
      await user.tab();

      // The handle sits first in the row, so Tab must step over it straight to
      // The selection checkbox; keyboard focus never lands on a control the
      // Keys cannot operate.
      expect(screen.getByLabelText("Select AAAA")).toHaveFocus();
    },
  hoveringGapBetweenRows =
    async function hoveringGapBetweenRows(): Promise<void> {
      const { container } = renderTable(),
        handle = await screen.findByLabelText("Reorder AAAA"),
        targetRow = rowFor(container, "CCCC");

      expect(targetRow).not.toBeNull();

      hoverGapDragSequence(container, handle, targetRow);

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith([2, THIRD_NOTE_ID, 1], 1);
      });
    },
  dragOverFilterRail = async function dragOverFilterRail(): Promise<void> {
    const { container } = renderTable(),
      handle = await screen.findByLabelText("Reorder AAAA"),
      shell = requireElement(container.querySelector(".table-shell")),
      scroller = requireElement(
        container.querySelector<HTMLElement>(".table-scroll-x"),
      ),
      { getBoundingClientRectSpy } = testState;

    // The rail is 48px tall, so the scrollport starts that far below the
    // Card's top edge. This is the geometry that used to make the rail a
    // Scroll hot zone.
    getBoundingClientRectSpy.mockImplementation(function mockedRect(
      this: LockedHTMLElement,
    ) {
      return boundsForElement(this, shell, scroller);
    });

    verifyRailDragDoesNotScroll({ handle, scroller, shell });
  },
  failedReorderRestoresOld =
    async function failedReorderRestoresOld(): Promise<void> {
      vi.mocked(reorderNotes).mockRejectedValue(
        new Error("Order could not be saved"),
      );
      const { container } = renderTable(),
        handle = await screen.findByLabelText("Reorder AAAA"),
        targetRow = rowFor(container, "CCCC");

      expect(targetRow).not.toBeNull();

      dragHandleToTarget(handle, targetRow);
      await expectSaveErrorShown();
      await waitFor(() => {
        expectRowLabelsContain(container, ["AAAA", "BBBB", "CCCC"]);
      });
    },
  dragGripNamesBoth = async function dragGripNamesBoth(): Promise<void> {
    renderTable();

    const handle = await screen.findByLabelText("Reorder AAAA");

    expect(handle).toHaveAttribute(
      "title",
      "Drag to reorder · Alt+Up/Down to move",
    );
  },
  dragPreviewTableWrapping =
    async function dragPreviewTableWrapping(): Promise<void> {
      renderTable();

      const handle = await screen.findByLabelText("Reorder AAAA"),
        dataTransfer = makeDataTransfer();

      dispatchDrag(handle, "dragstart", { dataTransfer });
      expectDragPreview();
      expectDragPreviewImage(dataTransfer);
      dispatchDrag(handle, "dragend", { dataTransfer });

      expect(document.querySelector(".table-drag-preview")).toBeNull();
    },
  registerNotesTableRowA = function registerNotesTableRowA(): void {
    test("tabbing from a row skips the pointer-only drag handle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tabbingRowSkipsPointer);
    });

    test("hovering the gap between rows keeps the drop placeholder steady", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, hoveringGapBetweenRows);
    });

    test("a drag over the filter rail leaves the rows where they are", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dragOverFilterRail);
    });
  },
  registerNotesTableRowB = function registerNotesTableRowB(): void {
    test("a failed reorder restores the old order and says why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedReorderRestoresOld);
    });

    test("the drag grip names both ways to reorder", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dragGripNamesBoth);
    });

    test("the drag preview is a table wrapping the cloned row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dragPreviewTableWrapping);
    });
  };

describe("notes table row reordering", () => {
  registerNotesTableRowA();
  registerNotesTableRowB();
});
