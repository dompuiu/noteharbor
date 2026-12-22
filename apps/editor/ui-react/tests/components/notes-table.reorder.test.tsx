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
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

interface ResolverQueue {
  push: (resolver: () => void) => void;
  take: () => () => void;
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

const testState: {
    getBoundingClientRectSpy: MockInstance<(this: HTMLElement) => DOMRect>;
  } = {
    getBoundingClientRectSpy: vi.fn<(this: HTMLElement) => DOMRect>(),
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
  sampleNotes = function sampleNotes(): DomainTypes.Note[] {
    return [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")];
  },
  sampleFiveNotes = function sampleFiveNotes(): DomainTypes.Note[] {
    return [
      ...sampleNotes(),
      note(FOURTH_NOTE_ID, "DDDD"),
      note(FIFTH_NOTE_ID, "EEEE"),
    ];
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Record<string, unknown>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer() {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn(),
      setDragImage: vi.fn(),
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
    element: HTMLElement,
    shell: Element,
    scroller: Element,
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
    byId: Map<number, DomainTypes.Note>,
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
    byId: Map<number, DomainTypes.Note>,
    ids: number[],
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
  renderTable = function renderTable() {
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
    container: HTMLElement,
  ): HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        ":scope tbody tr.table-row-link",
      ),
    ];
  },
  rowFor = function rowFor(
    container: HTMLElement,
    denomination: string,
  ): HTMLTableRowElement {
    const row = rowsInOrder(container).find((candidate) =>
      candidate.textContent.includes(denomination),
    );
    if (!row) {
      throw new Error(`Missing row for ${denomination}`);
    }
    return row;
  },
  rowDenominations = function rowDenominations(
    container: HTMLElement,
  ): string[] {
    return rowsInOrder(container).map(
      (row) => /[A-E]{4}/.exec(row.textContent)?.[0] ?? "",
    );
  },
  focusRow = async function focusRow(
    container: HTMLElement,
    denomination: string,
  ): Promise<HTMLTableRowElement> {
    const row = rowFor(container, denomination);

    expect(row).not.toBeNull();

    await act(async () => {
      row.focus();
    });
    return row;
  },
  // The server echoes the reordered notes back in these tests, so the rows stay
  // Mounted and focus can follow the moved row.
  echoReorderedNotes = function echoReorderedNotes(
    notes: DomainTypes.Note[],
    { failOnCall = 0 }: { failOnCall?: number } = {},
  ) {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let call = 0;

    vi.mocked(reorderNotes).mockImplementation((ids) => {
      call += 1;

      if (call === failOnCall) {
        return Promise.reject(new Error("Order could not be saved"));
      }

      return Promise.resolve(reorderedPayload(byId, ids));
    });
  },
  renderTableWithNotes = function renderTableWithNotes({
    failOnCall = 0,
    notes = sampleNotes(),
  }: {
    failOnCall?: number;
    notes?: DomainTypes.Note[];
  } = {}) {
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes, { failOnCall });
    return renderTable();
  },
  dispatchDrag = async function dispatchDrag(
    element: Element,
    type: string,
    properties: Record<string, unknown>,
  ) {
    await act(async () => {
      element.dispatchEvent(dragEvent(type, properties));
    });
  },
  dragHandleToTarget = async function dragHandleToTarget(
    handle: Element,
    targetRow: Element,
  ) {
    const dataTransfer = makeDataTransfer();
    await dispatchDrag(handle, "dragstart", { dataTransfer });
    await dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    await dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  hoverGapDragSequence = async function hoverGapDragSequence(
    container: HTMLElement,
    handle: Element,
    targetRow: Element,
  ) {
    const dataTransfer = makeDataTransfer();

    await dispatchDrag(handle, "dragstart", { dataTransfer });
    await dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });

    {
      const placeholder = requireElement(
        container.querySelector(".table-drop-placeholder-row"),
      );

      expect(placeholder).not.toBeNull();

      // The placeholder now sits under the pointer. Leaving the row for the
      // Placeholder must NOT clear the target, otherwise the placeholder
      // Unmounts and remounts in a loop (the flicker this fixes).
      await dispatchDrag(targetRow, "dragleave", {
        clientY: 400,
        dataTransfer,
        relatedTarget: placeholder,
      });

      expect(
        container.querySelector(".table-drop-placeholder-row"),
      ).not.toBeNull();

      // Releasing over the placeholder still commits the reorder.
      await dispatchDrag(placeholder, "drop", { clientY: 400, dataTransfer });
    }
  },
  verifyRailDragDoesNotScroll = async function verifyRailDragDoesNotScroll({
    handle,
    scroller,
    shell,
  }: {
    handle: Element;
    scroller: HTMLElement;
    shell: Element;
  }) {
    scroller.scrollTop = INITIAL_SCROLL_TOP;
    const dataTransfer = makeDataTransfer();

    await dispatchDrag(handle, "dragstart", { dataTransfer });
    // The pointer is in the rail's band: inside the old top hot zone but
    // Above the rows, so nothing should move.
    await dispatchDrag(shell, "dragover", { clientY: 120, dataTransfer });

    expect(scroller.scrollTop).toBe(INITIAL_SCROLL_TOP);

    // A drag just inside the scrollport's own top edge still scrolls.
    await dispatchDrag(shell, "dragover", { clientY: 160, dataTransfer });

    expect(scroller.scrollTop).toBeLessThan(INITIAL_SCROLL_TOP);

    // Cancel the drag so the preview clone does not outlive the test.
    await dispatchDrag(handle, "dragend", { dataTransfer });
  },
  dragFirstNoteToLast = async function dragFirstNoteToLast(
    container: HTMLElement,
  ) {
    const handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC"),
      dataTransfer = makeDataTransfer();

    await dispatchDrag(handle, "dragstart", { dataTransfer });
    await dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    await dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  expectDragPreview = function expectDragPreview() {
    const preview = document.querySelector(".table-drag-preview");

    expect(preview?.tagName).toBe("TABLE");
    expect(preview?.getAttribute("aria-hidden")).toBe("true");
    expect(preview?.querySelector("colgroup")).not.toBeNull();
    expect(preview?.querySelectorAll(":scope tbody tr")).toHaveLength(1);
    expect(preview?.textContent).toContain("AAAA");
  },
  expectDragPreviewImage = function expectDragPreviewImage(
    dataTransfer: ReturnType<typeof makeDataTransfer>,
  ) {
    const preview = document.querySelector(".table-drag-preview");

    expect(dataTransfer.setDragImage).toHaveBeenCalledWith(
      preview,
      DRAG_IMAGE_OFFSET,
      DRAG_IMAGE_OFFSET,
    );
  },
  expectCommittedDragFeedback = async function expectCommittedDragFeedback(
    container: HTMLElement,
  ) {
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
    expectedIds: number[],
  ) {
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenLastCalledWith(expectedIds, 1);
    });
  },
  waitForUndoHidden = async function waitForUndoHidden() {
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument();
    });
  },
  expectMoveFeedback = async function expectMoveFeedback(
    container: HTMLElement,
    announcerText: string,
    footerText: string,
  ) {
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
    container: HTMLElement,
    user: UserEvent,
  ) {
    await focusRow(container, "AAAA");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
  },
  waitForLastReorder = async function waitForLastReorder(
    expectedIds: number[],
  ) {
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenLastCalledWith(expectedIds, 1);
    });
  },
  pressAltDownAndWait = async function pressAltDownAndWait(
    user: UserEvent,
    expectedIds: number[],
  ) {
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitForLastReorder(expectedIds);
  },
  waitForFooterStatus = async function waitForFooterStatus(
    container: HTMLElement,
    text: string,
  ) {
    await waitFor(() => {
      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        text,
      );
    });
  },
  expectSaveErrorShown = async function expectSaveErrorShown() {
    await waitFor(() => {
      expect(screen.getByText("Order could not be saved")).toBeInTheDocument();
    });
  },
  waitForRowDenominations = async function waitForRowDenominations(
    container: HTMLElement,
    expected: string[],
  ) {
    await waitFor(() => {
      expect(rowDenominations(container)).toStrictEqual(expected);
    });
  },
  expectRowLabelsContain = function expectRowLabelsContain(
    container: HTMLElement,
    labels: string[],
  ) {
    const rows = [
      ...container.querySelectorAll(":scope tbody tr.table-row-link"),
    ].map((row) => row.textContent);

    for (const [index, label] of labels.entries()) {
      expect(rows[index]).toContain(label);
    }
  },
  deleteSelectedRowAndConfirm = async function deleteSelectedRowAndConfirm(
    user: UserEvent,
  ) {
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
    notes: DomainTypes.Note[],
  ) {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let saveCount = 0,
      resolveSecondSave: () => void = throwSecondSaveNotStarted;
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation((ids) => {
      saveCount += 1;
      const response = reorderedPayload(byId, ids);

      if (saveCount === 1) {
        return Promise.resolve(response);
      }

      return new Promise((resolve) => {
        resolveSecondSave = () => resolve(response);
      });
    });

    return { resolveNextSave: () => resolveSecondSave() };
  },
  expectSavingWithoutUndo = function expectSavingWithoutUndo() {
    expect(screen.getByText("Saving manual order...")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();
  },
  dragPointerRowToTarget = async function dragPointerRowToTarget(
    container: HTMLElement,
  ) {
    const handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC"),
      dataTransfer = makeDataTransfer();

    expect(targetRow).not.toBeNull();

    // Real drags start with a mouse press on the handle, which must not
    // Select the row by itself — selection happens on drop below.
    await act(async () => {
      handle.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    await dispatchDrag(handle, "dragstart", { dataTransfer });
    await dispatchDrag(targetRow, "dragover", { clientY: 400, dataTransfer });
    await dispatchDrag(targetRow, "drop", { clientY: 400, dataTransfer });
  },
  expectMovedRowFocused = async function expectMovedRowFocused(
    container: HTMLElement,
  ) {
    const movedRow = rowFor(container, "AAAA");
    await waitFor(() => {
      expect(movedRow).toHaveFocus();
    });

    expect(movedRow).toHaveClass("table-row-link--active");
  },
  expectFirstRowReorderShortcut = async function expectFirstRowReorderShortcut(
    container: HTMLElement,
  ) {
    const firstRow = await focusRow(container, "AAAA");

    expect(firstRow).toHaveAttribute(
      "aria-keyshortcuts",
      "Alt+ArrowUp Alt+ArrowDown",
    );
  },
  expectMovedAltDownState = function expectMovedAltDownState(
    container: HTMLElement,
  ) {
    expect(rowDenominations(container)).toStrictEqual(["BBBB", "AAAA", "CCCC"]);
    expect(rowFor(container, "AAAA")).toHaveFocus();
    expect(rowFor(container, "AAAA")).toHaveClass("table-row-link--active");
  },
  expectGappedSelectionMoveRefused =
    async function expectGappedSelectionMoveRefused(
      container: HTMLElement,
      user: UserEvent,
    ) {
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select DDDD"));
      await focusRow(container, "BBBB");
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
    container: HTMLElement,
    user: UserEvent,
  ) {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    await focusRow(container, "CCCC");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
  },
  waitForReorderCall = async function waitForReorderCall(
    expectedIds: number[],
  ) {
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(expectedIds, 1);
    });
  },
  mockRejectableReorder = function mockRejectableReorder() {
    let rejectSave: (error: Error) => void = throwSaveNotStarted;
    vi.mocked(reorderNotes).mockImplementation(() => {
      const returnValue = new Promise<ApiTypes.NotesPayload>(
        (_resolve, reject) => {
          rejectSave = reject;
        },
      );
      return returnValue;
    });
    return { rejectSave: (error: Error) => rejectSave(error) };
  },
  expectFailedKeyboardSaveRolledBack =
    async function expectFailedKeyboardSaveRolledBack(container: HTMLElement) {
      await expectSaveErrorShown();

      expect(rowDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
      ]);
      expect(rowFor(container, "AAAA")).toHaveFocus();
    },
  openRowMenu = async function openRowMenu(
    user: UserEvent,
    denomination: string,
  ) {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    return screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });
  },
  expectRowMenuEdgeState = function expectRowMenuEdgeState(menu: HTMLElement) {
    expect(
      within(menu).getByRole("menuitem", { name: "Move up" }),
    ).toBeDisabled();
    expect(
      within(menu).getByRole("menuitem", { name: "Move down" }),
    ).toBeEnabled();
  },
  activateMoveItem = async function activateMoveItem(
    user: UserEvent,
    menu: HTMLElement,
    itemName: string,
  ) {
    await user.click(within(menu).getByRole("menuitem", { name: itemName }));
  },
  expectFirstRowMenuEdgeState = async function expectFirstRowMenuEdgeState(
    user: UserEvent,
  ) {
    const menu = await openRowMenu(user, "AAAA");
    expectRowMenuEdgeState(menu);
    await user.keyboard("{Escape}");
  },
  moveRowViaMenu = async function moveRowViaMenu(
    container: HTMLElement,
    user: UserEvent,
  ) {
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
  expectBulkBarMovesDisabled = function expectBulkBarMovesDisabled() {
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
  ) {
    const menu = await openRowMenu(user, denomination);
    await activateMoveItem(user, menu, itemName);
  },
  getBulkMoveDownButton = function getBulkMoveDownButton() {
    const bar = screen.getByRole("region", { name: "Selection actions" });
    return within(bar).getByRole("button", {
      name: "Move 2 selected notes down",
    });
  },
  selectAndBulkMoveDown = async function selectAndBulkMoveDown(
    container: HTMLElement,
    user: UserEvent,
  ) {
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
    notes: DomainTypes.Note[],
  ) {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let resolveSave: () => void = throwSaveNotStarted;
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation((ids) => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        resolveSave = () => resolve(reorderedPayload(byId, ids));
      });
      return returnValue;
    });

    return { resolveNextSave: () => resolveSave() };
  },
  bulkMoveDownWhileSaving = async function bulkMoveDownWhileSaving(
    container: HTMLElement,
    user: UserEvent,
    resolveNextSave: () => void,
  ) {
    const moveDown = getBulkMoveDownButton();
    await user.click(moveDown);
    // The arrow keeps its node and its focus; it reports the save instead of
    // Vanishing or accepting a second press.
    await waitFor(() => {
      expect(moveDown).toHaveAttribute("aria-disabled", "true");
    });

    expect(moveDown).toHaveAttribute("title", "Saving manual order…");
    expect(moveDown).toHaveFocus();

    await act(async () => {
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
  expectGappedBulkBarDisabled = function expectGappedBulkBarDisabled() {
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
  expectBulkTopEdgeDisabled = function expectBulkTopEdgeDisabled() {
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
  expectBulkBottomEdgeDisabled = function expectBulkBottomEdgeDisabled() {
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
  ) {
    await user.click(screen.getByRole("button", { name: "Actions for AAAA" }));
    await screen.findByRole("menu", { name: "Actions for AAAA" });

    // Even with focus back on the trigger, the open panel owns the arrows.
    const trigger = screen.getByRole("button", { name: "Actions for AAAA" });
    await act(async () => {
      trigger.focus();
    });
  },
  burstMoveDown = async function burstMoveDown(container: HTMLElement) {
    const row = await focusRow(container, "AAAA");

    // Fire the repeats synchronously, before the debounce window closes: one
    // Request must carry the whole burst.
    await act(async () => {
      fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
      fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
    });
  },
  setupQueuedReorder = function setupQueuedReorder() {
    const notes = [
        note(1, "AAAA"),
        note(2, "BBBB"),
        note(THIRD_NOTE_ID, "CCCC"),
        note(FOURTH_NOTE_ID, "DDDD"),
      ],
      byId = new Map(notes.map((item) => [item.id, item])),
      resolvers = createResolverQueue();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation((ids) => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        resolvers.push(() => resolve(reorderedPayload(byId, ids)));
      });
      return returnValue;
    });
    return { container: renderTable().container, resolvers };
  },
  queueSecondMove = async function queueSecondMove(
    user: UserEvent,
    container: HTMLElement,
  ) {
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
    container: HTMLElement,
    resolvers: ResolverQueue,
    expectedIds: number[],
  ) {
    await act(async () => {
      resolvers.take()();
    });
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(expectedIds, 1);
    });
  },
  finishQueuedReorder = async function finishQueuedReorder(
    container: HTMLElement,
    resolvers: ResolverQueue,
    expectedRows: string[],
  ) {
    await act(async () => {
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
  registerNotesReorderTests1 = function registerNotesReorderTests1() {
    test("tabbing from a row skips the pointer-only drag handle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByLabelText("Reorder AAAA");
        {
          const row = rowFor(container, "AAAA");
          act(() => row.focus());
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

        await hoverGapDragSequence(container, handle, targetRow);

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
          this: HTMLElement,
        ) {
          return boundsForElement(this, shell, scroller);
        });

        await verifyRailDragDoesNotScroll({ handle, scroller, shell });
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

        await dragHandleToTarget(handle, targetRow);
        await expectSaveErrorShown();
        expectRowLabelsContain(container, ["AAAA", "BBBB", "CCCC"]);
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

        await dispatchDrag(handle, "dragstart", { dataTransfer });
        expectDragPreview();
        expectDragPreviewImage(dataTransfer);
        await dispatchDrag(handle, "dragend", { dataTransfer });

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
  registerNotesReorderTests2 = function registerNotesReorderTests2() {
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

        await act(async () => {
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
        await expectFirstRowReorderShortcut(container);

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
        await focusRow(container, "CCCC");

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
        await focusRow(container, "AAAA");
        await user.keyboard("{Alt>}{ArrowUp}{/Alt}");

        await focusRow(container, "CCCC");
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
  registerNotesReorderTests3 = function registerNotesReorderTests3() {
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
        await focusRow(container, "AAAA");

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
        await focusRow(container, "AAAA");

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
        await act(async () => {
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
        await focusRow(container, "BBBB");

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
  registerNotesReorderTests4 = function registerNotesReorderTests4() {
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
        await burstMoveDown(container);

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

vi.mock("../../src/lib/use-virtualizer", () => {
  const returnValue = {
    default: ({ count }: { count: number }) => {
      const returnValue = {
        getTotalSize: () => count * ROW_HEIGHT,
        getVirtualItems: () => {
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
        measureElement: () => {},
        scrollToIndex: () => {},
        scrollToOffset: () => {},
      };
      return returnValue;
    },
  };
  return returnValue;
});

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("notes table row reordering", () => {
  registerNotesReorderTests1();
  registerNotesReorderTests2();
  registerNotesReorderTests3();
  registerNotesReorderTests4();
});
