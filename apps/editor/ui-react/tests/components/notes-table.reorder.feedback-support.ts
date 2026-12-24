import { expect, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type ApiTypes from "../../src/types/api";
import type { UserEvent } from "@testing-library/user-event";
import reorderSupportModule from "./notes-table.reorder.support";

interface DragDataTransfer {
  readonly setDragImage: () => void;
}

const {
    DRAG_IMAGE_OFFSET,
    focusRow,
    getNotes,
    note,
    reorderNotes,
    reorderedPayload,
    rowDenominations,
    rowFor,
    throwSecondSaveNotStarted,
  } = reorderSupportModule,
  expectDragPreview = function expectDragPreview(): void {
    const preview = document.querySelector(".table-drag-preview");

    expect(preview?.tagName).toBe("TABLE");
    expect(preview?.getAttribute("aria-hidden")).toBe("true");
    expect(preview?.querySelector("colgroup")).not.toBeNull();
    expect(preview?.querySelectorAll(":scope tbody tr")).toHaveLength(1);
    expect(preview?.textContent).toContain("AAAA");
  },
  expectDragPreviewImage = function expectDragPreviewImage(
    dataTransfer: DragDataTransfer,
  ): void {
    const preview = document.querySelector(".table-drag-preview");

    expect(dataTransfer.setDragImage).toHaveBeenCalledWith(
      preview,
      DRAG_IMAGE_OFFSET,
      DRAG_IMAGE_OFFSET,
    );
  },
  expectCommittedDragFeedback = async function expectCommittedDragFeedback(
    container: LockedHTMLElement,
  ): Promise<void> {
    await waitFor(() => {
      expect(container.querySelector(".table-announcer")).toHaveTextContent(
        "Moved to position 3 of 3",
      );
    });
    const announcer = container.querySelector(".table-announcer");

    expect(announcer).toHaveAttribute("aria-live", "polite");
    expect(announcer).toHaveAttribute("aria-atomic", "true");
    expect(container.querySelector(".table-footer-status")).toHaveTextContent(
      "Moved to position 3",
    );
  },
  clickUndoAndExpectOrder = async function clickUndoAndExpectOrder(
    user: UserEvent,
    expectedIds: readonly number[],
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenLastCalledWith(expectedIds, 1);
    });
  },
  waitForUndoHidden = async function waitForUndoHidden(): Promise<void> {
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument();
    });
  },
  expectMoveFeedback = async function expectMoveFeedback(
    container: LockedHTMLElement,
    announcerText: string,
    footerText: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(container.querySelector(".table-announcer")).toHaveTextContent(
        announcerText,
      );
    });

    expect(container.querySelector(".table-footer-status")).toHaveTextContent(
      footerText,
    );
  },
  focusAndMoveDown = async function focusAndMoveDown(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    focusRow(container, "AAAA");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
  },
  waitForLastReorder = async function waitForLastReorder(
    expectedIds: readonly number[],
  ): Promise<void> {
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenLastCalledWith(expectedIds, 1);
    });
  },
  pressAltDownAndWait = async function pressAltDownAndWait(
    user: UserEvent,
    expectedIds: readonly number[],
  ): Promise<void> {
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitForLastReorder(expectedIds);
  },
  waitForFooterStatus = async function waitForFooterStatus(
    container: LockedHTMLElement,
    text: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        text,
      );
    });
  },
  expectSaveErrorShown = async function expectSaveErrorShown(): Promise<void> {
    await waitFor(() => {
      expect(screen.getByText("Order could not be saved")).toBeInTheDocument();
    });
  },
  waitForRowDenominations = async function waitForRowDenominations(
    container: LockedHTMLElement,
    expected: readonly string[],
  ): Promise<void> {
    await waitFor(() => {
      expect(rowDenominations(container)).toStrictEqual(expected);
    });
  },
  expectRowLabelsContain = function expectRowLabelsContain(
    container: LockedHTMLElement,
    labels: readonly string[],
  ): void {
    const rows = [
      ...container.querySelectorAll(":scope tbody tr.table-row-link"),
    ].map((row: LockedElement) => row.textContent);

    for (const [index, label] of labels.entries()) {
      expect(rows[index]).toContain(label);
    }
  },
  deleteSelectedRowAndConfirm = async function deleteSelectedRowAndConfirm(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select CCCC"));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");

    // The list that lands after the delete no longer has the committed ids.
    vi.mocked(getNotes).mockResolvedValue({
      notes: [note(2, "BBBB"), note(1, "AAAA")],
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  deferReorderSave = async function deferReorderSave(
    response: ApiTypes.NotesPayload,
    setResolver: (resolver: () => void) => void,
  ): Promise<ApiTypes.NotesPayload> {
    const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
      setResolver((): void => {
        resolve(response);
      });
    });
    return returnValue;
  },
  mockSequentialReorderApi = function mockSequentialReorderApi(
    notes: readonly DomainTypes.Note[],
    setResolver: (resolver: () => void) => void,
  ): void {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let saveCount = 0;
    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      saveCount += 1;
      const response = reorderedPayload(byId, ids);
      if (saveCount === 1) {
        return response;
      }
      return deferReorderSave(response, setResolver);
    });
  },
  mockSequentialReorderSaves = function mockSequentialReorderSaves(
    notes: readonly DomainTypes.Note[],
  ): { resolveNextSave: () => void } {
    let resolveSecondSave: () => void = throwSecondSaveNotStarted;
    vi.mocked(getNotes).mockResolvedValue({ notes });
    mockSequentialReorderApi(notes, (resolver) => {
      resolveSecondSave = resolver;
    });
    return {
      resolveNextSave: (): void => {
        resolveSecondSave();
      },
    };
  },
  expectSavingWithoutUndo = function expectSavingWithoutUndo(): void {
    expect(screen.getByText("Saving manual order...")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();
  },
  expectMovedRowFocused = async function expectMovedRowFocused(
    container: LockedHTMLElement,
  ): Promise<void> {
    const movedRow = rowFor(container, "AAAA");
    await waitFor(() => {
      expect(movedRow).toHaveFocus();
    });

    expect(movedRow).toHaveClass("table-row-link--active");
  },
  expectFirstRowReorderShortcut = function expectFirstRowReorderShortcut(
    container: LockedHTMLElement,
  ): void {
    const firstRow = focusRow(container, "AAAA");

    expect(firstRow).toHaveAttribute(
      "aria-keyshortcuts",
      "Alt+ArrowUp Alt+ArrowDown",
    );
  },
  expectMovedAltDownState = function expectMovedAltDownState(
    container: LockedHTMLElement,
  ): void {
    expect(rowDenominations(container)).toStrictEqual(["BBBB", "AAAA", "CCCC"]);
    expect(rowFor(container, "AAAA")).toHaveFocus();
    expect(rowFor(container, "AAAA")).toHaveClass("table-row-link--active");
  },
  feedbackSupport = {
    clickUndoAndExpectOrder,
    deleteSelectedRowAndConfirm,
    expectCommittedDragFeedback,
    expectDragPreview,
    expectDragPreviewImage,
    expectFirstRowReorderShortcut,
    expectMoveFeedback,
    expectMovedAltDownState,
    expectMovedRowFocused,
    expectRowLabelsContain,
    expectSaveErrorShown,
    expectSavingWithoutUndo,
    focusAndMoveDown,
    mockSequentialReorderSaves,
    pressAltDownAndWait,
    waitForFooterStatus,
    waitForLastReorder,
    waitForRowDenominations,
    waitForUndoHidden,
  };

export default feedbackSupport;
