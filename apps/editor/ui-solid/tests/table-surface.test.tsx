/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, eslint/no-magic-numbers, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Table surface tests drive spacers, gutter, header selection, scroll, scrollbar callbacks and small note ids and indices directly. */
import { Errored, createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import TableSurface from "../src/components/table-surface";
import fixturesModule from "./support/fixtures";
import noteRowModelModule from "../src/lib/note-row-model";
import performanceRowsModule from "../src/lib/performance-rows";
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
  makeRowModel = function makeRowModel(
    note: DomainTypes.Note,
  ): TableViewTypes.NoteRowModel {
    return buildNoteRowModel({
      columnWidths: { tags: 200 },
      columns: tableColumns,
      firstPinnedEndColumnKey: "actions",
      lastStickyColumnKey: "catalog_number",
      marks: {},
      note,
      stickyLeftByColumn: { catalog_number: 0 },
      stickyRightByColumn: { actions: 0 },
    });
  },
  makeNoteById = function makeNoteById(id: number): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${String(id)}`,
      display_order: id,
      id,
    });
  },
  bodyRows = function bodyRows(): NodeListOf<HTMLTableRowElement> {
    return document.querySelectorAll<HTMLTableRowElement>(
      "tbody tr.table-row-link",
    );
  },
  rowForNote = function rowForNote(noteId: number): HTMLTableRowElement {
    const checkbox = screen.getByRole("checkbox", {
        name: `Select NOTE-${String(noteId)}`,
      }),
      row = checkbox.closest("tr");
    if (row === null) {
      throw new TypeError("Expected a table row for the note checkbox");
    }
    return row;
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
      onRowElementRelease: noop,
      onRowFocus: noop,
      onRowKeyDown: noop,
      onRowMouseDown: noop,
      onRowMouseUp: noop,
      onThumbElement: noop,
      onThumbElementRelease: noop,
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
  createRowRect = function createRowRect(): {
    readonly bottom: number;
    readonly height: number;
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly width: number;
    readonly x: number;
    readonly y: number;
  } {
    return {
      bottom: 90,
      height: 45,
      left: 0,
      right: 200,
      top: 45,
      width: 200,
      x: 0,
      y: 45,
    };
  },
  createRowElementTracking = function createRowElementTracking(
    rowElements: Map<number, HTMLTableRowElement>,
  ): Pick<TableViewTypes.RowHandlers, "onRowElement" | "onRowElementRelease"> {
    return {
      onRowElement: (noteId, element): void => {
        if (element instanceof HTMLTableRowElement) {
          rowElements.set(noteId, element);
          return;
        }
        rowElements.delete(noteId);
      },
      onRowElementRelease: (noteId, element): void => {
        if (rowElements.get(noteId) === element) {
          rowElements.delete(noteId);
        }
      },
    };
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
      model = makeRowModel(note);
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
  },
  renderReactiveTable = function renderReactiveTable(options: {
    readonly canReorder?: boolean;
    readonly notes: () => readonly DomainTypes.Note[];
    readonly rowModels: ReadonlyMap<number, TableViewTypes.NoteRowModel>;
    readonly virtualRows: () => readonly { readonly index: number }[];
  }): ReturnType<typeof renderInRouter> {
    const canReorder = options.canReorder ?? false,
      base = makeProperties({
        canReorder,
        rowCount: options.notes().length,
      }),
      Probe = function Probe(): JSX.Element {
        return (
          <TableSurface
            {...base}
            canReorder={canReorder}
            notes={options.notes()}
            rowCount={options.notes().length}
            rowModelsByNoteId={{
              get: (noteId: number) => options.rowModels.get(noteId),
            }}
            virtualRows={options.virtualRows()}
          />
        );
      };
    return renderInRouter(() => <Probe />);
  };

describe("table surface", () => {
  test("renders spacers, gutter, selection header and routes scroll/navigation callbacks", () => {
    expect.hasAssertions();

    const onScrollStart = vi.fn<() => void>(),
      properties = makeProperties({ onScrollStart }),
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
    dispatchEvent(new Event("resize"));
    frames.at(-1)?.(0);
    scrollContainer().dispatchEvent(new Event("scroll"));

    expect(onScrollStart).toHaveBeenCalled();
    expect(properties.onScroll).not.toHaveBeenCalled();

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

  test("withholds rows and spacers until the table width is measured", () => {
    expect.hasAssertions();

    const [rowsReady, setRowsReady] = createSignal(false),
      base = makeProperties({
        bottomSpacerHeight: 179_055,
        topSpacerHeight: 20,
      }),
      Probe = function Probe(): JSX.Element {
        return <TableSurface {...base} rowsReady={rowsReady()} />;
      },
      rendered = renderInRouter(() => <Probe />);
    flushStagedWrites();

    expect(document.querySelectorAll(".table-spacer-row")).toHaveLength(0);
    expect(bodyRows()).toHaveLength(0);
    expect(document.querySelector("table")).toHaveAttribute(
      "aria-busy",
      "true",
    );

    setRowsReady(true);
    flushStagedWrites();

    expect(document.querySelectorAll(".table-spacer-row")).toHaveLength(2);
    expect(bodyRows()).toHaveLength(1);
    expect(document.querySelector("table")).not.toHaveAttribute("aria-busy");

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

  test("reuses existing row nodes when the scroll window shifts", () => {
    expect.hasAssertions();

    const notes = [1, 2, 3, 4, 5, 6].map((id) => makeNoteById(id)),
      rowModels = new Map<number, TableViewTypes.NoteRowModel>(
        notes.map((note) => [note.id, makeRowModel(note)]),
      ),
      getModel = vi.spyOn(rowModels, "get"),
      readsFor = function readsFor(noteId: number): number {
        return getModel.mock.calls.filter(([id]) => id === noteId).length;
      },
      [virtualRows, setVirtualRows] = createSignal([
        { index: 0 },
        { index: 1 },
        { index: 2 },
        { index: 3 },
      ]),
      rendered = renderReactiveTable({
        notes: () => notes,
        rowModels,
        virtualRows,
      });
    flushStagedWrites();

    {
      const firstRow = rowForNote(1),
        thirdRow = rowForNote(3),
        thirdActions = thirdRow.querySelector(".row-menu-btn"),
        fourthRow = rowForNote(4),
        thirdReads = readsFor(3),
        fourthReads = readsFor(4),
        fifthReads = readsFor(5);

      expect(bodyRows()).toHaveLength(4);
      expect(thirdReads).toBeGreaterThan(0);
      expect(fourthReads).toBeGreaterThan(0);

      setVirtualRows([{ index: 2 }, { index: 3 }, { index: 4 }, { index: 5 }]);
      flushStagedWrites();

      expect(firstRow.isConnected).toBe(false);
      expect(bodyRows()[0]).toBe(thirdRow);
      expect(bodyRows()[1]).toBe(fourthRow);
      expect(bodyRows()).toHaveLength(4);
      expect(rowForNote(3)).toBe(thirdRow);
      expect(rowForNote(4)).toBe(fourthRow);
      expect(rowForNote(3).querySelector(".row-menu-btn")).toBe(thirdActions);
      expect(rowForNote(5)).toBe(bodyRows()[2]);
      expect(rowForNote(6)).toBe(bodyRows()[3]);
      expect(readsFor(3)).toBe(thirdReads);
      expect(readsFor(4)).toBe(fourthReads);
      expect(readsFor(5)).toBeGreaterThan(fifthReads);
    }

    rendered.unmount();
  });

  test("selection and drag only rederive affected rows", () => {
    expect.hasAssertions();

    const notes = [1, 2, 3, 4].map((id) => makeNoteById(id)),
      rowModels = new Map<number, TableViewTypes.NoteRowModel>(
        notes.map((note) => [note.id, makeRowModel(note)]),
      ),
      getModel = vi.spyOn(rowModels, "get"),
      rowElements = new Map<number, HTMLTableRowElement>(),
      handlers: TableViewTypes.RowHandlers = {
        ...makeHandlers(),
        ...createRowElementTracking(rowElements),
      },
      [selectedIds, setSelectedIds] = createSignal<ReadonlySet<number>>(
        new Set<number>(),
      ),
      base = makeProperties({
        canReorder: true,
        handlers,
        notes,
        reorderRail: true,
        rowCount: notes.length,
        rowElementFor: (noteId): HTMLTableRowElement | undefined =>
          rowElements.get(noteId),
        rowModelsByNoteId: {
          get: (noteId): TableViewTypes.NoteRowModel | undefined =>
            rowModels.get(noteId),
        },
        virtualRows: notes.map((_note, index) => ({ index })),
      }),
      Probe = function Probe(): JSX.Element {
        return <TableSurface {...base} selectedIdSet={selectedIds()} />;
      },
      performanceRows = new Set<number>(),
      rendered = (function renderTable(): ReturnType<typeof renderInRouter> {
        Reflect.set(
          globalThis,
          performanceRowsModule.PERF_ROWS_KEY,
          performanceRows,
        );
        return renderInRouter(() => <Probe />);
      })(),
      idsRead = function idsRead(): number[] {
        return [
          ...new Set(getModel.mock.calls.map(([noteId]) => noteId)),
        ].toSorted((left, right) => left - right);
      };
    try {
      flushStagedWrites();
      getModel.mockClear();
      performanceRows.clear();

      setSelectedIds(new Set([2]));
      flushStagedWrites();

      expect(idsRead()).toStrictEqual([2]);
      expect([...performanceRows]).toStrictEqual([2]);

      getModel.mockClear();
      performanceRows.clear();

      const handle = screen.getByRole("button", {
          name: "Reorder NOTE-1",
        }),
        transfer = {
          effectAllowed: "",
          setData: vi.fn(),
          setDragImage: vi.fn(),
        },
        dragStart = new Event("dragstart", {
          bubbles: true,
          cancelable: true,
        }),
        dragOver = new Event("dragover", {
          bubbles: true,
          cancelable: true,
        }),
        repeatedOver = new Event("dragover", {
          bubbles: true,
          cancelable: true,
        }),
        secondRow = rowForNote(2);
      Object.defineProperty(dragStart, "dataTransfer", { value: transfer });
      Object.defineProperty(dragOver, "clientY", { value: 0 });
      Object.defineProperty(repeatedOver, "clientY", { value: 0 });
      Object.defineProperties(secondRow, {
        getBoundingClientRect: {
          configurable: true,
          value: createRowRect,
        },
      });
      handle.dispatchEvent(dragStart);
      flushStagedWrites();

      expect(idsRead()).toStrictEqual([1]);
      expect([...performanceRows]).toStrictEqual([1]);

      getModel.mockClear();
      performanceRows.clear();

      secondRow.dispatchEvent(dragOver);
      flushStagedWrites();

      expect(idsRead()).toStrictEqual([1, 2]);
      expect(
        [...performanceRows].toSorted((left, right) => left - right),
      ).toStrictEqual([1, 2]);

      getModel.mockClear();
      performanceRows.clear();

      secondRow.dispatchEvent(repeatedOver);
      flushStagedWrites();

      expect(idsRead()).toStrictEqual([]);
      expect([...performanceRows]).toStrictEqual([]);

      getModel.mockClear();
      performanceRows.clear();
      fireEvent.dragEnd(handle);
      flushStagedWrites();

      expect(idsRead()).toStrictEqual([1, 2]);
      expect(
        [...performanceRows].toSorted((left, right) => left - right),
      ).toStrictEqual([1, 2]);
    } finally {
      rendered.unmount();
      document.querySelector(".table-drag-preview")?.remove();
      Reflect.deleteProperty(globalThis, performanceRowsModule.PERF_ROWS_KEY);
    }
  });

  test("updates row index state in place when notes move", () => {
    expect.hasAssertions();

    const notes = [1, 2, 3, 4].map((id) => makeNoteById(id)),
      rowModels = new Map<number, TableViewTypes.NoteRowModel>(
        notes.map((note) => [note.id, makeRowModel(note)]),
      ),
      [currentNotes, setCurrentNotes] = createSignal(notes),
      virtualRows = notes.map((_note, index) => ({ index })),
      rendered = renderReactiveTable({
        canReorder: true,
        notes: currentNotes,
        rowModels,
        virtualRows: () => virtualRows,
      });
    flushStagedWrites();

    {
      const row = rowForNote(1),
        expectMoveMenu = function expectMoveMenu(options: {
          readonly moveDownDisabled: boolean;
          readonly moveUpDisabled: boolean;
        }): void {
          fireEvent.click(
            screen.getByRole("button", { name: "Actions for NOTE-1" }),
          );
          flushStagedWrites();

          const upItem = screen.getByRole("menuitem", { name: "Move up" }),
            downItem = screen.getByRole("menuitem", { name: "Move down" });

          expect(upItem).toHaveProperty("disabled", options.moveUpDisabled);
          expect(downItem).toHaveProperty("disabled", options.moveDownDisabled);

          fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
          flushStagedWrites();
        };

      expect(row).toHaveAttribute("data-index", "0");
      expect(row).not.toHaveClass("table-row-link--zebra");

      expectMoveMenu({ moveDownDisabled: false, moveUpDisabled: true });

      setCurrentNotes([notes[1], notes[0], notes[2], notes[3]]);
      flushStagedWrites();

      expect(rowForNote(1)).toBe(row);
      expect(row).toHaveAttribute("data-index", "1");
      expect(row).toHaveClass("table-row-link--zebra");

      expectMoveMenu({ moveDownDisabled: false, moveUpDisabled: false });

      setCurrentNotes([notes[1], notes[2], notes[3], notes[0]]);
      flushStagedWrites();

      expect(rowForNote(1)).toBe(row);
      expect(row).toHaveAttribute("data-index", "3");
      expect(row).toHaveClass("table-row-link--zebra");

      expectMoveMenu({ moveDownDisabled: true, moveUpDisabled: false });
    }

    rendered.unmount();
  });
});
