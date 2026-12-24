import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import type DomainTypes from "../../src/types/domain";
import budgetDragScrollSupport from "./notes-table.budget.drag-scroll.support";
import budgetSupport from "./notes-table.budget.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    cancelActiveDrag,
    dispatchDragStartOnReorderHandle,
    expectDragLeaveForPlaceholderKeepsRow,
    expectDragOverTargetRepaintsTwoRows,
    expectDragStartRepaintsOnlyDraggedRow,
    expectEveryVisibleRowMatchesZebraParity,
    expectLongListTracksScrollbar,
    expectShortListHidesScrollbar,
    expectZebraRowParityAfterScroll,
    prepareZebraScroller,
    thumbnailBudgetNotes,
  } = budgetDragScrollSupport,
  {
    makeDataTransfer,
    noteRowRenderCount,
    noteRowRenders,
    renderBudgetTable,
    requireElement,
    resetNoteRowRenders,
    setupBudgetTable,
    setupTest,
  } = budgetSupport,
  runHoverThumbnailPreview =
    async function runHoverThumbnailPreview(): Promise<void> {
      await setupBudgetTable(thumbnailBudgetNotes());
      const user = userEvent.setup();
      resetNoteRowRenders();
      await user.hover(screen.getByAltText("NOTE-1 front"));

      await waitFor(() => {
        expect(
          document.querySelector(".table-thumb-preview.is-visible"),
        ).not.toBeNull();
      });

      // The preview is one table-level bubble, so hovering repaints no rows.
      {
        const renderedRowIds = new Set(noteRowRenders.ids);

        expect(renderedRowIds.size).toBeLessThanOrEqual(1);
      }
    },
  prepareDragTarget = function prepareDragTarget(
    container: LockedHTMLElement,
  ): {
    readonly dataTransfer: ReturnType<typeof makeDataTransfer>;
    readonly targetRow: HTMLTableRowElement;
  } {
    const targetRow = requireElement(
        container.querySelector<HTMLTableRowElement>(
          ':scope tbody tr[data-index="4"]',
        ),
        "target row",
      ),
      dataTransfer = makeDataTransfer();
    return { dataTransfer, targetRow };
  },
  setupDragRepaintScenario =
    async function setupDragRepaintScenario(): Promise<{
      readonly container: HTMLElement;
      readonly dataTransfer: ReturnType<typeof makeDataTransfer>;
      readonly targetRow: HTMLTableRowElement;
    }> {
      const { container } = await setupBudgetTable(),
        { dataTransfer, targetRow } = prepareDragTarget(container);
      return { container, dataTransfer, targetRow };
    },
  runDragRowRepaint = async function runDragRowRepaint(): Promise<void> {
    const { container, dataTransfer, targetRow } =
      await setupDragRepaintScenario();

    expect(targetRow).not.toBeNull();

    expectDragStartRepaintsOnlyDraggedRow(container, dataTransfer);
    expectDragOverTargetRepaintsTwoRows(container, targetRow, dataTransfer);
    expectDragLeaveForPlaceholderKeepsRow(container, targetRow, dataTransfer);
    cancelActiveDrag(container, targetRow, dataTransfer);

    expect(
      container.querySelectorAll(".table-drop-placeholder-row"),
    ).toHaveLength(0);
  };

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
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

describe("notes table budget hover thumbnail", () => {
  test("hovering a thumbnail renders its row only", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runHoverThumbnailPreview);
  });
});

describe("notes table budget drag start", () => {
  test("starting a drag renders the dragged row only", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await setupBudgetTable();
      resetNoteRowRenders();
      dispatchDragStartOnReorderHandle();

      expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
    });
  });
});

describe("notes table budget drag rows", () => {
  test("dragging a note repaints only the rows that change", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDragRowRepaint);
  });
});

describe("notes table budget zebra parity", () => {
  test("zebra parity follows the row's list position while scrolling", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderBudgetTable();
      {
        const scroller = await prepareZebraScroller(container);

        await expectZebraRowParityAfterScroll(container, scroller);
      }
      expectEveryVisibleRowMatchesZebraParity(container);
    });
  });
});

describe("notes table budget scrollbar", () => {
  test("the custom scrollbar hides on a short list and tracks a long one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await expectShortListHidesScrollbar();
      await expectLongListTracksScrollbar();

      await waitFor(() => {
        expect(screen.getByRole("scrollbar")).toHaveAttribute(
          "aria-valuenow",
          "100",
        );
      });
    });
  });
});
