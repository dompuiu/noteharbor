/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Table surface tests drive spacers, gutter, header selection, scroll and scrollbar callbacks directly. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import { Errored } from "solid-js";
import TableSurface from "../src/components/table-surface";
import fixturesModule from "./support/fixtures";
import noteRowModelModule from "../src/lib/note-row-model";
import renderInRouter from "./support/render-in-router";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";
import tableColumnsModule from "../src/lib/table-columns";

const { buildNoteRowModel } = noteRowModelModule,
  { tableColumns } = tableColumnsModule,
  { makeNote } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  EMPTY_FIND_MARKS = new Map<
    number,
    Readonly<Record<string, readonly string[]>>
  >(),
  EMPTY_ROW_ELEMENTS = new Map<number, LockedHTMLTableRowElement>(),
  EMPTY_ROW_MODELS = new Map<number, TableViewTypes.NoteRowModel>(),
  noop = function noop(): void {
    return;
  },
  getEmptyFindMarks = function getEmptyFindMarks(
    noteId: number,
  ): Readonly<Record<string, readonly string[]>> | undefined {
    return EMPTY_FIND_MARKS.get(noteId);
  },
  getEmptyRowElement = function getEmptyRowElement(
    noteId: number,
  ): LockedHTMLTableRowElement | undefined {
    return EMPTY_ROW_ELEMENTS.get(noteId);
  },
  getEmptyRowModel = function getEmptyRowModel(
    noteId: number,
  ): TableViewTypes.NoteRowModel | undefined {
    return EMPTY_ROW_MODELS.get(noteId);
  },
  scrollContainer = function scrollContainer(): HTMLElement {
    return requireElement(document.querySelector(".table-scroll-x"));
  },
  verticalScrollbar = function verticalScrollbar(): HTMLElement {
    return screen.getByRole("scrollbar", {
      name: "Scroll notes table vertically",
    });
  },
  makeHandlers = function makeHandlers(): TableViewTypes.RowHandlers {
    return {
      onActionsRef: noop,
      onApplyTagFilter: noop,
      onCopyNote: noop,
      onDeleteNote: noop,
      onEditNote: noop,
      onInsertNoteAfter: noop,
      onMoveNote: noop,
      onOpenNote: noop,
      onReorderNote: noop,
      onRowBlur: noop,
      onRowClick: noop,
      onRowElement: noop,
      onRowFocus: noop,
      onRowKeyDown: noop,
      onRowMouseDown: noop,
      onRowMouseUp: noop,
      onThumbElement: noop,
      onThumbEnter: noop,
      onThumbLeave: noop,
      onToggleSelection: noop,
    };
  },
  scrollHandlers = {
    onClickCapture: noop,
    onLostPointerCapture: noop,
    onMouseDown: noop,
    onPointerCancel: noop,
    onPointerDown: noop,
    onPointerMove: noop,
    onPointerUp: noop,
  },
  makeProperties = function makeProperties(
    overrides: Partial<Parameters<typeof TableSurface>[0]> = {},
  ): Parameters<typeof TableSurface>[0] {
    const note = makeNote({
        catalog_number: "Fr. 1",
        denomination: "1 Leu",
        display_order: 1,
        id: 1,
        serial: "SER-1",
        tags: [{ id: 1, name: "silver" }],
      }),
      model = buildNoteRowModel({
        columnWidths: { tags: 200 },
        columns: tableColumns,
        firstPinnedEndColumnKey: "actions",
        lastStickyColumnKey: "catalog_number",
        marks: {},
        note,
        stickyLeftByColumn: { catalog_number: 0 },
        stickyRightByColumn: { actions: 0 },
      });
    return {
      activeNoteId: undefined,
      allVisibleSelected: false,
      ariaBusy: false,
      ariaLabel: "Test table",
      bottomSpacerHeight: 30,
      bulkBarOpen: false,
      canMove: false,
      canReorder: false,
      columnWidths: { tags: 200 },
      columns: tableColumns,
      dragStateRef: {
        current: { draggedNoteId: undefined, dropTarget: undefined },
      },
      emptyContent: <span>empty</span>,
      emptyView: false,
      findBar: undefined,
      findCurrentNoteId: undefined,
      findMarksByNoteId: { get: getEmptyFindMarks },
      gutterWidth: 14,
      handlers: makeHandlers(),
      loading: false,
      notes: [note],
      onFirstRow: vi.fn<() => void>(),
      onLastRow: vi.fn<() => void>(),
      onPage: vi.fn<(direction: number) => void>(),
      onReorder: noop,
      onScroll: vi.fn<() => void>(),
      onVisibleChange: vi.fn<(isVisible: boolean) => void>(),
      reorderRail: false,
      rowCount: 1,
      rowElementFor: getEmptyRowElement,
      rowHeight: 45,
      rowModelsByNoteId: {
        get: (noteId: number): TableViewTypes.NoteRowModel | undefined => {
          if (noteId === note.id) {
            return model;
          }
          return getEmptyRowModel(noteId);
        },
      },
      scrollHandlers,
      scrollRef: {
        current: document.querySelector<HTMLDivElement>(".missing-scroller"),
      },
      selectAllRef: {
        current: document.querySelector<HTMLInputElement>(
          ".missing-select-all",
        ),
      },
      selectedIdSet: new Set<number>(),
      showGutter: true,
      sortDirection: "asc",
      sortKey: undefined,
      tableCellAttributes: () => ({ elementClass: "cell", style: {} }),
      toggleAllVisible: vi.fn<() => void>(),
      toggleSort: vi.fn<(key: string) => void>(),
      topSpacerHeight: 20,
      totalColumnCount: tableColumns.length,
      virtualRows: [{ index: 0 }],
      ...overrides,
    };
  };

describe("table surface", () => {
  test("renders spacers, gutter, selection header and routes scroll/navigation callbacks", () => {
    expect.hasAssertions();

    const properties = makeProperties(),
      frames: FrameRequestCallback[] = [],
      rendered = renderInRouter(() => <TableSurface {...properties} />);
    flushStagedWrites();

    expect(document.querySelectorAll(".table-spacer-row")).toHaveLength(2);
    expect(document.querySelectorAll(".table-gutter-cell")).toHaveLength(2);

    fireEvent.click(requireElement(document.querySelectorAll("thead th")[1]));

    expect(properties.toggleAllVisible).toHaveBeenCalled();

    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(
      (callback) => {
        frames.push(callback);
        return frames.length;
      },
    );
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(noop);
    Object.defineProperties(scrollContainer(), {
      clientHeight: {
        configurable: true,
        value: 400,
      },
      scrollHeight: {
        configurable: true,
        value: 1200,
      },
      scrollTop: {
        configurable: true,
        value: 0,
        writable: true,
      },
    });
    scrollContainer().dispatchEvent(new Event("scroll"));
    frames.at(-1)?.(0);
    flushStagedWrites();

    expect(properties.onScroll).toHaveBeenCalled();

    fireEvent.keyDown(verticalScrollbar(), { key: "ArrowDown" });
    fireEvent.keyDown(verticalScrollbar(), { key: "ArrowUp" });
    fireEvent.keyDown(verticalScrollbar(), { key: "Home" });
    fireEvent.keyDown(verticalScrollbar(), { key: "End" });
    fireEvent.keyDown(verticalScrollbar(), { key: "PageDown" });
    fireEvent.keyDown(verticalScrollbar(), { key: "PageUp" });

    expect(properties.onFirstRow).toHaveBeenCalled();
    expect(properties.onLastRow).toHaveBeenCalled();
    expect(properties.onPage).toHaveBeenCalledWith(1);
    expect(properties.onPage).toHaveBeenCalledWith(-1);

    rendered.unmount();
  });

  test("surfaces a missing row model through the error boundary", () => {
    expect.hasAssertions();

    const properties = makeProperties({
      rowModelsByNoteId: { get: getEmptyRowModel },
    });

    renderInRouter(() => {
      const result = (
        <Errored fallback={(error) => <span>{String(error())}</span>}>
          <TableSurface {...properties} />
        </Errored>
      );
      return result;
    });
    flushStagedWrites();

    expect(
      screen.getByText("Error: Missing row model for note 1"),
    ).toBeInTheDocument();
  });

  test("renders optional chrome and forwards scroll pointer handlers", () => {
    expect.hasAssertions();

    const events: string[] = [],
      scrollHandlers: TableViewTypes.ColumnPanScrollHandlers = {
        onClickCapture: (): void => {
          events.push("click");
        },
        onLostPointerCapture: (): void => {
          events.push("lost");
        },
        onMouseDown: (): void => {
          events.push("mouse");
        },
        onPointerCancel: (): void => {
          events.push("cancel");
        },
        onPointerDown: (): void => {
          events.push("down");
        },
        onPointerMove: (): void => {
          events.push("move");
        },
        onPointerUp: (): void => {
          events.push("up");
        },
      },
      properties = makeProperties({
        ariaBusy: true,
        ariaLabel: undefined,
        reorderRail: true,
        scrollHandlers,
        virtualRows: [{ index: 0 }, { index: tableColumns.length + 1 }],
      }),
      rendered = renderInRouter(() => <TableSurface {...properties} />),
      scroller = scrollContainer();
    flushStagedWrites();

    expect(
      document.querySelector(".table-scroll-x")?.getAttribute("role"),
    ).toBeNull();

    fireEvent.mouseDown(scroller);
    fireEvent.pointerDown(scroller);
    fireEvent.pointerMove(scroller);
    fireEvent.pointerUp(scroller);
    fireEvent.pointerCancel(scroller);
    scroller.dispatchEvent(new Event("lostpointercapture", { bubbles: true }));

    expect(events).toStrictEqual([
      "mouse",
      "down",
      "move",
      "up",
      "cancel",
      "lost",
    ]);

    rendered.unmount();
  });
});
