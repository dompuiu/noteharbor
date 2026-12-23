import { type MockInstance, describe, expect, test, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

interface ResolverQueue {
  readonly push: (resolver: () => void) => void;
  readonly take: () => () => void;
}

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

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const testState: {
    getBoundingClientRectSpy: MockInstance<
      typeof HTMLElement.prototype.getBoundingClientRect
    >;
  } = {
    getBoundingClientRectSpy:
      vi.fn<typeof HTMLElement.prototype.getBoundingClientRect>(),
  },
  { makeCollection, makeNote } = fixturesModule,
  { chooseFilterField } = filterBarModule,
  { deleteNote, getNotes, reorderNotes } = apiModule,
  throwSecondSaveNotStarted = function throwSecondSaveNotStarted(): never {
    throw new Error("second save was never started");
  },
  throwSaveNotStarted = function throwSaveNotStarted(): never {
    throw new Error("save was never started");
  },
  ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  FIFTH_NOTE_ID = 5,
  SHELL_TOP = 100,
  SCROLLER_TOP = 148,
  TABLE_BOTTOM = 700,
  INITIAL_SCROLL_TOP = 100,
  DRAG_IMAGE_OFFSET = 24,
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  sampleNotes = function sampleNotes(): readonly DomainTypes.Note[] {
    return [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")];
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    testState.getBoundingClientRectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        bottom: 600,
        height: 600,
        left: 0,
        right: 1000,
        toJSON: () => ({}),
        top: 0,
        width: 1000,
        x: 0,
        y: 0,
      });
    vi.mocked(getNotes).mockResolvedValue({
      notes: sampleNotes(),
    });
    vi.mocked(reorderNotes).mockResolvedValue({ notes: [] });
  },
  sampleFiveNotes = function sampleFiveNotes(): readonly DomainTypes.Note[] {
    return [
      ...sampleNotes(),
      note(FOURTH_NOTE_ID, "DDDD"),
      note(FIFTH_NOTE_ID, "EEEE"),
    ];
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): TestDataTransfer {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn<() => void>(),
      setDragImage: vi.fn<() => void>(),
    };
  },
  bounds = function bounds(top: number, bottom: number): DOMRect {
    return {
      bottom,
      height: bottom - top,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top,
      width: 1000,
      x: 0,
      y: top,
    };
  },
  boundsForElement = function boundsForElement(
    element: LockedHTMLElement,
    shell: LockedElement,
    scroller: LockedElement,
  ): DOMRect {
    if (element === shell) {
      return bounds(SHELL_TOP, TABLE_BOTTOM);
    }
    if (element === scroller) {
      return bounds(SCROLLER_TOP, TABLE_BOTTOM);
    }
    return bounds(0, ROW_HEIGHT);
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  requireNote = function requireNote(
    byId: Readonly<Map<number, DomainTypes.Note>>,
    id: number,
  ): DomainTypes.Note {
    const found = byId.get(id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  createResolverQueue = function createResolverQueue(): ResolverQueue {
    const queuedResolvers: (() => void)[] = [];
    let nextIndex = 0;
    return {
      push: function push(resolver: () => void): void {
        queuedResolvers.push(resolver);
      },
      take: function take(): () => void {
        const resolver = queuedResolvers.at(nextIndex);
        nextIndex += 1;
        if (!resolver) {
          throw new Error("No queued resolver");
        }
        return resolver;
      },
    };
  },
  reorderedPayload = function reorderedPayload(
    byId: Readonly<Map<number, DomainTypes.Note>>,
    ids: readonly number[],
  ): ApiTypes.NotesPayload {
    return {
      notes: ids.map((id, index) => {
        const returnValue = {
          ...requireNote(byId, id),
          display_order: index + 1,
        };
        return returnValue;
      }),
    };
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  rowsInOrder = function rowsInOrder(
    container: LockedHTMLElement,
  ): readonly HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        ":scope tbody tr.table-row-link",
      ),
    ];
  },
  rowFor = function rowFor(
    container: LockedHTMLElement,
    denomination: string,
  ): HTMLTableRowElement {
    const row = rowsInOrder(container).find((candidate: LockedHTMLElement) =>
      candidate.textContent.includes(denomination),
    );
    if (!row) {
      throw new Error(`Missing row for ${denomination}`);
    }
    return row;
  },
  rowDenominations = function rowDenominations(
    container: LockedHTMLElement,
  ): readonly string[] {
    return rowsInOrder(container).map(
      (row: LockedHTMLElement) => /[A-E]{4}/.exec(row.textContent)?.[0] ?? "",
    );
  },
  focusRow = function focusRow(
    container: LockedHTMLElement,
    denomination: string,
  ): HTMLTableRowElement {
    const row = rowFor(container, denomination);

    expect(row).not.toBeNull();

    act(() => {
      row.focus();
    });
    return row;
  },
  // The server echoes the reordered notes back in these tests, so the rows stay
  // Mounted and focus can follow the moved row.
  echoReorderedNotes = function echoReorderedNotes(
    notes: readonly DomainTypes.Note[],
    { failOnCall = 0 }: { readonly failOnCall?: number } = {},
  ): void {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let call = 0;

    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      await Promise.resolve();
      call += 1;

      if (call === failOnCall) {
        throw new Error("Order could not be saved");
      }

      return reorderedPayload(byId, ids);
    });
  },
  renderTableWithNotes = function renderTableWithNotes({
    failOnCall = 0,
    notes = sampleNotes(),
  }: {
    readonly failOnCall?: number;
    readonly notes?: readonly DomainTypes.Note[];
  } = {}): ReturnType<typeof render> {
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes, { failOnCall });
    return renderTable();
  },
  dispatchDrag = function dispatchDrag(
    element: LockedElement,
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): void {
    act(() => {
      element.dispatchEvent(dragEvent(type, properties));
    });
  },
  dragHandleToTarget = function dragHandleToTarget(
    handle: LockedElement,
    targetRow: LockedElement,
  ): void {
    const dataTransfer = makeDataTransfer();
    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  hoverGapDragSequence = function hoverGapDragSequence(
    container: LockedHTMLElement,
    handle: LockedElement,
    targetRow: LockedElement,
  ): void {
    const dataTransfer = makeDataTransfer();

    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });

    {
      const placeholder = requireElement(
        container.querySelector(".table-drop-placeholder-row"),
      );

      expect(placeholder).not.toBeNull();

      // The placeholder now sits under the pointer. Leaving the row for the
      // Placeholder must NOT clear the target, otherwise the placeholder
      // Unmounts and remounts in a loop (the flicker this fixes).
      dispatchDrag(targetRow, "dragleave", {
        clientY: 400,
        dataTransfer,
        relatedTarget: placeholder,
      });

      expect(
        container.querySelector(".table-drop-placeholder-row"),
      ).not.toBeNull();

      // Releasing over the placeholder still commits the reorder.
      dispatchDrag(placeholder, "drop", { clientY: 400, dataTransfer });
    }
  },
  verifyRailDragDoesNotScroll = function verifyRailDragDoesNotScroll({
    handle,
    scroller,
    shell,
  }: {
    readonly handle: LockedElement;
    readonly scroller: LockedHTMLElement;
    readonly shell: LockedElement;
  }): void {
    Reflect.set(scroller, "scrollTop", INITIAL_SCROLL_TOP);
    const dataTransfer = makeDataTransfer();

    dispatchDrag(handle, "dragstart", { dataTransfer });
    // The pointer is in the rail's band: inside the old top hot zone but
    // Above the rows, so nothing should move.
    dispatchDrag(shell, "dragover", { clientY: 120, dataTransfer });

    expect(scroller.scrollTop).toBe(INITIAL_SCROLL_TOP);

    // A drag just inside the scrollport's own top edge still scrolls.
    dispatchDrag(shell, "dragover", { clientY: 160, dataTransfer });

    expect(scroller.scrollTop).toBeLessThan(INITIAL_SCROLL_TOP);

    // Cancel the drag so the preview clone does not outlive the test.
    dispatchDrag(handle, "dragend", { dataTransfer });
  },
  dragFirstNoteToLast = async function dragFirstNoteToLast(
    container: LockedHTMLElement,
  ): Promise<void> {
    const handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC"),
      dataTransfer = makeDataTransfer();

    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  expectDragPreview = function expectDragPreview(): void {
    const preview = document.querySelector(".table-drag-preview");

    expect(preview?.tagName).toBe("TABLE");
    expect(preview?.getAttribute("aria-hidden")).toBe("true");
    expect(preview?.querySelector("colgroup")).not.toBeNull();
    expect(preview?.querySelectorAll(":scope tbody tr")).toHaveLength(1);
    expect(preview?.textContent).toContain("AAAA");
  },
  expectDragPreviewImage = function expectDragPreviewImage(
    dataTransfer: TestDataTransfer,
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
  mockSequentialReorderSaves = function mockSequentialReorderSaves(
    notes: readonly DomainTypes.Note[],
  ): { resolveNextSave: () => void } {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let saveCount = 0,
      resolveSecondSave: () => void = throwSecondSaveNotStarted;
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      saveCount += 1;
      const response = reorderedPayload(byId, ids);

      if (saveCount === 1) {
        return response;
      }

      return new Promise((resolve) => {
        resolveSecondSave = (): void => {
          resolve(response);
        };
      });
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
  dragPointerRowToTarget = async function dragPointerRowToTarget(
    container: LockedHTMLElement,
  ): Promise<void> {
    const handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC"),
      dataTransfer = makeDataTransfer();

    expect(targetRow).not.toBeNull();

    // Real drags start with a mouse press on the handle, which must not
    // Select the row by itself — selection happens on drop below.
    act(() => {
      handle.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    dispatchDrag(handle, "dragstart", { dataTransfer });
    dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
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
  expectGappedSelectionMoveRefused =
    async function expectGappedSelectionMoveRefused(
      container: LockedHTMLElement,
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select DDDD"));
      focusRow(container, "BBBB");
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(rowDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "DDDD",
        "EEEE",
      ]);
      expect(reorderNotes).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(container.querySelector(".table-announcer")).toHaveTextContent(
          "Select a continuous range to reorder",
        );
      });
    },
  selectRangeAndMoveDown = async function selectRangeAndMoveDown(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    focusRow(container, "CCCC");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
  },
  waitForReorderCall = async function waitForReorderCall(
    expectedIds: readonly number[],
  ): Promise<void> {
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(expectedIds, 1);
    });
  },
  mockRejectableReorder = function mockRejectableReorder(): {
    rejectSave: (error: Readonly<Error>) => void;
  } {
    let rejectSave: (error: Readonly<Error>) => void = throwSaveNotStarted;
    vi.mocked(reorderNotes).mockImplementation(async () => {
      const returnValue = new Promise<ApiTypes.NotesPayload>(
        (_resolve, reject) => {
          rejectSave = reject;
        },
      );
      return returnValue;
    });
    return {
      rejectSave: (error: Readonly<Error>): void => {
        rejectSave(error);
      },
    };
  },
  expectFailedKeyboardSaveRolledBack =
    async function expectFailedKeyboardSaveRolledBack(
      container: LockedHTMLElement,
    ): Promise<void> {
      await expectSaveErrorShown();
      await waitFor(() => {
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);
        expect(rowFor(container, "AAAA")).toHaveFocus();
      });
    },
  openRowMenu = async function openRowMenu(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    return screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });
  },
  expectRowMenuEdgeState = function expectRowMenuEdgeState(
    menu: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(menu)).getByRole("menuitem", {
        name: "Move up",
      }),
    ).toBeDisabled();
    expect(
      within(domTypeGuards.requireHTMLElement(menu)).getByRole("menuitem", {
        name: "Move down",
      }),
    ).toBeEnabled();
  },
  activateMoveItem = async function activateMoveItem(
    user: UserEvent,
    menu: LockedHTMLElement,
    itemName: string,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(menu)).getByRole("menuitem", {
        name: itemName,
      }),
    );
  },
  expectFirstRowMenuEdgeState = async function expectFirstRowMenuEdgeState(
    user: UserEvent,
  ): Promise<void> {
    const menu = await openRowMenu(user, "AAAA");
    expectRowMenuEdgeState(menu);
    await user.keyboard("{Escape}");
  },
  moveRowViaMenu = async function moveRowViaMenu(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    const menu = await openRowMenu(user, "CCCC");
    // The menu is row-scoped even with a multi-selection: no count, and only
    // CCCC moves.
    await activateMoveItem(user, menu, "Move down");

    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "BBBB",
      "DDDD",
      "CCCC",
      "EEEE",
    ]);
  },
  expectBulkBarMovesDisabled = function expectBulkBarMovesDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" });

    expect(
      within(bar).getByRole("button", { name: "Move 2 selected notes up" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      within(bar).getByRole("button", { name: "Move 2 selected notes down" }),
    ).toHaveAttribute("aria-disabled", "true");
  },
  moveRowThroughMenu = async function moveRowThroughMenu(
    user: UserEvent,
    denomination: string,
    itemName: string,
  ): Promise<void> {
    const menu = await openRowMenu(user, denomination);
    await activateMoveItem(user, menu, itemName);
  },
  getBulkMoveDownButton = function getBulkMoveDownButton(): HTMLElement {
    const bar = screen.getByRole("region", { name: "Selection actions" });
    return within(bar).getByRole("button", {
      name: "Move 2 selected notes down",
    });
  },
  selectAndBulkMoveDown = async function selectAndBulkMoveDown(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    const moveDown = getBulkMoveDownButton();

    expect(moveDown).toBeEnabled();

    await user.click(moveDown);

    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "DDDD",
      "BBBB",
      "CCCC",
      "EEEE",
    ]);
    expect(screen.getByLabelText("Select BBBB")).toBeChecked();
    expect(screen.getByLabelText("Select CCCC")).toBeChecked();
    expect(moveDown).toHaveFocus();
  },
  mockDeferredBulkReorder = function mockDeferredBulkReorder(
    notes: readonly DomainTypes.Note[],
  ): { resolveNextSave: () => void } {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let resolveSave: () => void = throwSaveNotStarted;
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        resolveSave = (): void => {
          resolve(reorderedPayload(byId, ids));
        };
      });
      return returnValue;
    });

    return {
      resolveNextSave: (): void => {
        resolveSave();
      },
    };
  },
  bulkMoveDownWhileSaving = async function bulkMoveDownWhileSaving(
    container: LockedHTMLElement,
    user: UserEvent,
    resolveNextSave: () => void,
  ): Promise<void> {
    const moveDown = getBulkMoveDownButton();
    await user.click(moveDown);
    // The arrow keeps its node and its focus; it reports the save instead of
    // Vanishing or accepting a second press.
    await waitFor(() => {
      expect(moveDown).toHaveAttribute("aria-disabled", "true");
    });

    expect(moveDown).toHaveAttribute("title", "Saving manual order…");
    expect(moveDown).toHaveFocus();

    act(() => {
      resolveNextSave();
    });
    await waitFor(() => {
      expect(moveDown).not.toHaveAttribute("aria-disabled");
    });

    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "DDDD",
      "BBBB",
      "CCCC",
      "EEEE",
    ]);
  },
  expectGappedBulkBarDisabled = function expectGappedBulkBarDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      moveUp = within(bar).getByRole("button", {
        name: "Move 2 selected notes up",
      }),
      moveDown = within(bar).getByRole("button", {
        name: "Move 2 selected notes down",
      });

    expect(moveUp).toHaveAttribute("aria-disabled", "true");
    expect(moveDown).toHaveAttribute("aria-disabled", "true");
    expect(moveUp).toHaveAccessibleDescription(
      "Select a continuous range to reorder",
    );
    expect(moveUp).toHaveAttribute(
      "title",
      "Select a continuous range to reorder",
    );
  },
  expectBulkTopEdgeDisabled = function expectBulkTopEdgeDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      moveUp = within(bar).getByRole("button", {
        name: "Move 2 selected notes up",
      });

    expect(moveUp).toHaveAttribute("aria-disabled", "true");
    expect(moveUp).toHaveAttribute(
      "title",
      "The selection is already at the top",
    );
    expect(moveUp).toHaveAccessibleDescription(
      "The selection is already at the top",
    );
  },
  expectBulkBottomEdgeDisabled = function expectBulkBottomEdgeDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      moveDown = within(bar).getByRole("button", {
        name: "Move 2 selected notes down",
      });

    expect(moveDown).toHaveAttribute("aria-disabled", "true");
    expect(moveDown).toHaveAccessibleDescription(
      "The selection is already at the bottom",
    );
  },
  openRowMenuAndRefocusTrigger = async function openRowMenuAndRefocusTrigger(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for AAAA" }));
    await screen.findByRole("menu", { name: "Actions for AAAA" });

    // Even with focus back on the trigger, the open panel owns the arrows.
    const trigger = screen.getByRole("button", { name: "Actions for AAAA" });
    act(() => {
      trigger.focus();
    });
  },
  burstMoveDown = function burstMoveDown(container: LockedHTMLElement): void {
    const row = focusRow(container, "AAAA");

    // Fire the repeats synchronously, before the debounce window closes: one
    // Request must carry the whole burst.
    act(() => {
      fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
      fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
    });
  },
  setupQueuedReorder = function setupQueuedReorder(): {
    container: HTMLElement;
    resolvers: ResolverQueue;
  } {
    const notes = [
        note(1, "AAAA"),
        note(2, "BBBB"),
        note(THIRD_NOTE_ID, "CCCC"),
        note(FOURTH_NOTE_ID, "DDDD"),
      ],
      byId = new Map(notes.map((item) => [item.id, item])),
      resolvers = createResolverQueue();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        resolvers.push(() => {
          resolve(reorderedPayload(byId, ids));
        });
      });
      return returnValue;
    });
    return { container: renderTable().container, resolvers };
  },
  queueSecondMove = async function queueSecondMove(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    // The first save is still open; this repeat queues behind it instead of
    // Being dropped by the save-in-flight gate.
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(rowDenominations(container)).toStrictEqual([
      "BBBB",
      "CCCC",
      "AAAA",
      "DDDD",
    ]);
    expect(reorderNotes).toHaveBeenCalledTimes(1);
  },
  resolveQueuedReorderAndExpect = async function resolveQueuedReorderAndExpect(
    container: LockedHTMLElement,
    resolvers: ResolverQueue,
    expectedIds: readonly number[],
  ): Promise<void> {
    act(() => {
      resolvers.take()();
    });
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(expectedIds, 1);
    });
  },
  finishQueuedReorder = async function finishQueuedReorder(
    container: LockedHTMLElement,
    resolvers: ResolverQueue,
    expectedRows: readonly string[],
  ): Promise<void> {
    act(() => {
      resolvers.take()();
    });
    await waitFor(() => {
      expect(
        screen.queryByText("Saving manual order..."),
      ).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(rowDenominations(container)).toStrictEqual(expectedRows);
    });
  },
  registerNotesReorderTests1 = function registerNotesReorderTests1(): void {
    test("tabbing from a row skips the pointer-only drag handle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });

    test("hovering the gap between rows keeps the drop placeholder steady", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable(),
          handle = await screen.findByLabelText("Reorder AAAA"),
          targetRow = rowFor(container, "CCCC");

        expect(targetRow).not.toBeNull();

        hoverGapDragSequence(container, handle, targetRow);

        await waitFor(() => {
          expect(reorderNotes).toHaveBeenCalledWith([2, THIRD_NOTE_ID, 1], 1);
        });
      });
    });

    test("a drag over the filter rail leaves the rows where they are", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable(),
          handle = await screen.findByLabelText("Reorder AAAA"),
          shell = requireElement(container.querySelector(".table-shell")),
          scroller = requireElement(
            container.querySelector<HTMLElement>(".table-scroll-x"),
          ),
          getBoundingClientRectSpy = testState.getBoundingClientRectSpy;

        // The rail is 48px tall, so the scrollport starts that far below the
        // Card's top edge. This is the geometry that used to make the rail a
        // Scroll hot zone.
        getBoundingClientRectSpy.mockImplementation(function mockedRect(
          this: LockedHTMLElement,
        ) {
          return boundsForElement(this, shell, scroller);
        });

        verifyRailDragDoesNotScroll({ handle, scroller, shell });
      });
    });

    test("a failed reorder restores the old order and says why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });

    test("the drag grip names both ways to reorder", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        const handle = await screen.findByLabelText("Reorder AAAA");

        expect(handle).toHaveAttribute(
          "title",
          "Drag to reorder · Alt+Up/Down to move",
        );
      });
    });

    test("the drag preview is a table wrapping the cloned row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        const handle = await screen.findByLabelText("Reorder AAAA"),
          dataTransfer = makeDataTransfer();

        dispatchDrag(handle, "dragstart", { dataTransfer });
        expectDragPreview();
        expectDragPreviewImage(dataTransfer);
        dispatchDrag(handle, "dragend", { dataTransfer });

        expect(document.querySelector(".table-drag-preview")).toBeNull();
      });
    });

    test("a committed drag announces its landed position and offers undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleNotes() });

        await screen.findByText("AAAA");
        await dragFirstNoteToLast(container);
        await expectCommittedDragFeedback(container);

        await clickUndoAndExpectOrder(user, [1, 2, THIRD_NOTE_ID]);

        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);

        await waitForUndoHidden();
      });
    });

    test("a committed keyboard move announces the same position and offers undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes();

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await expectMoveFeedback(
          container,
          "Moved to position 2 of 3",
          "Moved to position 2",
        );

        expect(
          screen.getByRole("button", { name: "Undo" }),
        ).toBeInTheDocument();
      });
    });

    test("a second reorder replaces the one undo target", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes();

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await waitForLastReorder([2, 1, THIRD_NOTE_ID]);
        await screen.findByRole("button", { name: "Undo" });

        await pressAltDownAndWait(user, [2, THIRD_NOTE_ID, 1]);
        await waitForFooterStatus(container, "Moved to position 3");
        await clickUndoAndExpectOrder(user, [2, 1, THIRD_NOTE_ID]);

        expect(rowDenominations(container)).toStrictEqual([
          "BBBB",
          "AAAA",
          "CCCC",
        ]);
      });
    });

    test("a failed save leaves the previous undo offer alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({
            failOnCall: 2,
            notes: sampleNotes(),
          });

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await screen.findByRole("button", { name: "Undo" });

        await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
        await expectSaveErrorShown();
        await waitForRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);

        expect(
          container.querySelector(".table-footer-status"),
        ).toHaveTextContent("Moved to position 2");

        await clickUndoAndExpectOrder(user, [1, 2, THIRD_NOTE_ID]);
      });
    });
  },
  registerNotesReorderTests2 = function registerNotesReorderTests2(): void {
    test("changing the sort hides undo instead of saving an order it cannot show", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes();

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await screen.findByRole("button", { name: "Undo" });

        await user.click(screen.getByRole("button", { name: "Company" }));
        await waitForUndoHidden();

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("a failed undo keeps the offer and restores the committed order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({
            failOnCall: 2,
            notes: sampleNotes(),
          });

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await screen.findByRole("button", { name: "Undo" });

        await user.click(screen.getByRole("button", { name: "Undo" }));
        await expectSaveErrorShown();
        await waitForRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);

        // The undo did not land, so the offer it came from is still valid.
        expect(
          container.querySelector(".table-footer-status"),
        ).toHaveTextContent("Moved to position 2");

        expect(
          screen.getByRole("button", { name: "Undo" }),
        ).toBeInTheDocument();
      });
    });

    test("deleting a row withdraws the undo offer", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes();

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await screen.findByRole("button", { name: "Undo" });

        await deleteSelectedRowAndConfirm(user);
        await waitFor(() => {
          expect(deleteNote).toHaveBeenCalledWith(THIRD_NOTE_ID, 1);
        });
        await waitForUndoHidden();

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("undo is not offered while an order save is in flight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { resolveNextSave } = mockSequentialReorderSaves(sampleNotes()),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await screen.findByRole("button", { name: "Undo" });

        await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
        await waitFor(() => {
          expect(reorderNotes).toHaveBeenCalledTimes(2);
        });

        expectSavingWithoutUndo();

        act(() => {
          resolveNextSave();
        });
        await screen.findByRole("button", { name: "Undo" });
      });
    });

    test("dropping a row moves the keyboard cursor to its new place", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // The server echoes the reordered notes back; the rows stay mounted.
        vi.mocked(reorderNotes).mockResolvedValue({
          notes: [
            note(2, "BBBB"),
            note(THIRD_NOTE_ID, "CCCC"),
            note(1, "AAAA"),
          ],
        });
        const { container } = renderTable();

        await dragPointerRowToTarget(container);
        await waitForReorderCall([2, THIRD_NOTE_ID, 1]);
        await expectMovedRowFocused(container);
      });
    });

    test("alt+Down saves the new order and focus follows the moved row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes();

        await screen.findByText("AAAA");
        expectFirstRowReorderShortcut(container);

        await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

        expectMovedAltDownState(container);
        await waitForLastReorder([2, 1, THIRD_NOTE_ID]);

        expect(reorderNotes).toHaveBeenCalledTimes(1);
        expect(rowFor(container, "AAAA")).toHaveFocus();
      });
    });

    test("alt+Up saves the new order and keeps the cursor on the moved row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("CCCC");
        focusRow(container, "CCCC");

        await user.keyboard("{Alt>}{ArrowUp}{/Alt}");

        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "CCCC",
          "BBBB",
        ]);
        expect(rowFor(container, "CCCC")).toHaveFocus();

        await waitFor(() => {
          expect(reorderNotes).toHaveBeenCalledWith([1, THIRD_NOTE_ID, 2], 1);
        });

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("a gapped selection refuses the keyboard move and announces why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

        await screen.findByText("AAAA");
        await expectGappedSelectionMoveRefused(container, user);
      });
    });

    test("the run moves past a neighbour as one block", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

        await screen.findByText("AAAA");
        await selectRangeAndMoveDown(container, user);

        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "DDDD",
          "BBBB",
          "CCCC",
          "EEEE",
        ]);
        expect(rowFor(container, "CCCC")).toHaveFocus();

        await waitForReorderCall([
          1,
          FOURTH_NOTE_ID,
          2,
          THIRD_NOTE_ID,
          FIFTH_NOTE_ID,
        ]);

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("a run at either edge is a no-op with no request", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        focusRow(container, "AAAA");
        await user.keyboard("{Alt>}{ArrowUp}{/Alt}");

        focusRow(container, "CCCC");
        await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);
      });
    });
  },
  registerNotesReorderTests3 = function registerNotesReorderTests3(): void {
    test("a filtered view refuses the move and announces why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await chooseFilterField(user, "Denomination");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "AAAA{Enter}",
        );
        focusRow(container, "AAAA");

        await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual(["AAAA"]);

        await waitFor(() => {
          expect(container.querySelector(".table-announcer")).toHaveTextContent(
            "Clear filters to reorder",
          );
        });
      });
    });

    test("a non-default sort refuses the move and announces the sort hint", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await user.click(screen.getByRole("button", { name: "Company" }));
        focusRow(container, "AAAA");

        await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);

        await waitFor(() => {
          expect(container.querySelector(".table-announcer")).toHaveTextContent(
            "Sort by # ascending to reorder",
          );
        });
      });
    });

    test("a failed keyboard save rolls the order back and says why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { rejectSave } = mockRejectableReorder(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);

        // The optimistic move lands at once...
        expect(rowDenominations(container)).toStrictEqual([
          "BBBB",
          "AAAA",
          "CCCC",
        ]);

        await waitForReorderCall([2, 1, THIRD_NOTE_ID]);

        expect(rowDenominations(container)).toStrictEqual([
          "BBBB",
          "AAAA",
          "CCCC",
        ]);

        // ...and the rejection restores the order from before the move.
        act(() => {
          rejectSave(new Error("Order could not be saved"));
        });
        await expectFailedKeyboardSaveRolledBack(container);
      });
    });

    test("shift+Up/Down still leaves the order alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("BBBB");
        focusRow(container, "BBBB");

        await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
        await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);
        expect(rowFor(container, "BBBB")).toHaveFocus();
      });
    });

    test("the row menu hides the move items when the view cannot reorder", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        await screen.findByText("AAAA");
        await user.click(screen.getByRole("button", { name: "Company" }));
        await user.click(
          screen.getByRole("button", { name: "Actions for AAAA" }),
        );

        {
          const menu = await screen.findByRole("menu", {
            name: "Actions for AAAA",
          });

          expect(
            within(menu).queryByRole("menuitem", { name: "Move up" }),
          ).not.toBeInTheDocument();
          expect(
            within(menu).queryByRole("menuitem", { name: "Move down" }),
          ).not.toBeInTheDocument();
        }
      });
    });

    test("the row menu disables the edge moves and moves only its row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

        await screen.findByText("AAAA");
        await expectFirstRowMenuEdgeState(user);
        await moveRowViaMenu(container, user);

        expect(screen.getByLabelText("Select BBBB")).toBeChecked();
        expect(screen.getByLabelText("Select CCCC")).toBeChecked();

        expectBulkBarMovesDisabled();

        await waitForReorderCall([
          1,
          2,
          FOURTH_NOTE_ID,
          THIRD_NOTE_ID,
          FIFTH_NOTE_ID,
        ]);

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("the menu on a row outside the selection moves that row alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

        await screen.findByText("AAAA");
        await user.click(screen.getByLabelText("Select BBBB"));
        await user.click(screen.getByLabelText("Select CCCC"));
        await moveRowThroughMenu(user, "EEEE", "Move up");

        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
          "EEEE",
          "DDDD",
        ]);

        await waitForReorderCall([
          1,
          2,
          THIRD_NOTE_ID,
          FIFTH_NOTE_ID,
          FOURTH_NOTE_ID,
        ]);

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("the bulk bar moves a contiguous selection as one block", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

        await screen.findByText("AAAA");
        await selectAndBulkMoveDown(container, user);
        await waitForReorderCall([
          1,
          FOURTH_NOTE_ID,
          2,
          THIRD_NOTE_ID,
          FIFTH_NOTE_ID,
        ]);

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("the bulk move stays mounted and focused while the save is in flight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { resolveNextSave } = mockDeferredBulkReorder(sampleFiveNotes()),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await user.click(screen.getByLabelText("Select BBBB"));
        await user.click(screen.getByLabelText("Select CCCC"));
        await bulkMoveDownWhileSaving(container, user, resolveNextSave);
      });
    });

    test("the bulk bar refuses a gapped selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

        await screen.findByText("AAAA");
        await user.click(screen.getByLabelText("Select AAAA"));
        await user.click(screen.getByLabelText("Select CCCC"));
        expectGappedBulkBarDisabled();

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
          "DDDD",
          "EEEE",
        ]);
      });
    });
  },
  registerNotesReorderTests4 = function registerNotesReorderTests4(): void {
    test("the bulk bar disables the move that is already at the edge", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await user.click(screen.getByLabelText("Select AAAA"));
        await user.click(screen.getByLabelText("Select BBBB"));
        expectBulkTopEdgeDisabled();

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);
      });
    });

    test("the bulk bar disables the move at the bottom edge", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

        await screen.findByText("AAAA");
        await user.click(screen.getByLabelText("Select DDDD"));
        await user.click(screen.getByLabelText("Select EEEE"));
        expectBulkBottomEdgeDisabled();

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
          "DDDD",
          "EEEE",
        ]);
      });
    });

    test("the bulk bar hides its move buttons when the view cannot reorder", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        await screen.findByText("AAAA");
        await user.click(screen.getByRole("button", { name: "Company" }));
        await user.click(screen.getByLabelText("Select AAAA"));

        {
          const bar = screen.getByRole("region", { name: "Selection actions" });

          expect(
            within(bar).queryByRole("button", {
              name: /^Move 1 selected note/,
            }),
          ).not.toBeInTheDocument();
        }
      });
    });

    test("an open row menu keeps its keys instead of reordering the row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await openRowMenuAndRefocusTrigger(user);
        await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

        expect(reorderNotes).not.toHaveBeenCalled();
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);
      });
    });

    test("a burst of key presses saves once after the last move", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTableWithNotes({
          notes: sampleFiveNotes(),
        });

        await screen.findByText("AAAA");
        burstMoveDown(container);

        expect(rowDenominations(container)).toStrictEqual([
          "BBBB",
          "CCCC",
          "AAAA",
          "DDDD",
          "EEEE",
        ]);

        await waitForReorderCall([
          2,
          THIRD_NOTE_ID,
          1,
          FOURTH_NOTE_ID,
          FIFTH_NOTE_ID,
        ]);

        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });
    });

    test("a move queued behind an in-flight save still lands", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container, resolvers } = setupQueuedReorder();

        await screen.findByText("AAAA");
        await focusAndMoveDown(container, user);
        await waitForReorderCall([2, 1, THIRD_NOTE_ID, FOURTH_NOTE_ID]);
        await queueSecondMove(user, container);
        await resolveQueuedReorderAndExpect(container, resolvers, [
          2,
          THIRD_NOTE_ID,
          1,
          FOURTH_NOTE_ID,
        ]);
        await finishQueuedReorder(container, resolvers, [
          "BBBB",
          "CCCC",
          "AAAA",
          "DDDD",
        ]);

        expect(reorderNotes).toHaveBeenCalledTimes(2);
      });
    });
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: () => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: () => void;
        scrollToOffset: () => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
            const returnValue = Array.from({ length: count }, (_, index) => {
              const returnValue = {
                end: (index + 1) * ROW_HEIGHT,
                index,
                key: index,
                size: ROW_HEIGHT,
                start: index * ROW_HEIGHT,
              };
              return returnValue;
            });
            return returnValue;
          },
          measureElement: (): void => {},
          scrollToIndex: (): void => {},
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("notes table row reordering", () => {
  registerNotesReorderTests1();
  registerNotesReorderTests2();
  registerNotesReorderTests3();
  registerNotesReorderTests4();
});
