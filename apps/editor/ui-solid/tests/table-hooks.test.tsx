/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Table hook tests drive reactive options and DOM/scroll interactions directly. */
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import tableColumnsModule from "../src/lib/table-columns";
import useNoteView from "../src/lib/use-note-view";
import useNotesTable from "../src/lib/use-notes-table";
import useTableFind from "../src/lib/use-table-find";
import useTableViewState from "../src/lib/use-table-view-state";

vi.mock("../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./support/solid-virtualizer");
  return { default: virtualizerModule.default };
});

type KeyEventOptions = Readonly<
  Partial<
    Pick<LockedDOMKeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">
  >
>;
const { flushStagedWrites, resolveStagedWrites } = solidHarness,
  { getTableColumn, tableColumns } = tableColumnsModule,
  { makeCondition, makeNote } = fixturesModule,
  NOTE_ID_THREE = 3,
  NOTE_ID_NINE = 9,
  MISSING_NOTE_ID = 99,
  INITIAL_TABLE_WIDTH = 420,
  UPDATED_TABLE_WIDTH = 500,
  SCROLLER_EXTENT = 500,
  SCROLLER_CLIENT_WIDTH = 300,
  SCROLLER_SCROLL_WIDTH = 800,
  PAN_DELTA = 10,
  COLUMN_WINDOW_SIZE = 5,
  EMPTY_NOTE_IDS: readonly (number | undefined)[] = [],
  settle = async function settle(): Promise<void> {
    await Promise.resolve();
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, 0);
    });
    await resolveStagedWrites();
  },
  makeKey = function makeKey(
    key: string,
    options: KeyEventOptions = {},
  ): LockedDOMKeyboardEvent {
    const target = document.createElement("div");
    return {
      altKey: false,
      bubbles: false,
      cancelable: false,
      code: "",
      ctrlKey: false,
      currentTarget: target,
      defaultPrevented: false,
      eventPhase: 0,
      getModifierState: (): boolean => false,
      key,
      metaKey: false,
      preventDefault: vi.fn<() => void>(),
      repeat: false,
      shiftKey: false,
      stopPropagation: vi.fn<() => void>(),
      target,
      timeStamp: 0,
      type: "keydown",
      ...options,
    };
  },
  makeRect = function makeRect(width: number): DOMRect {
    return {
      bottom: SCROLLER_EXTENT,
      height: SCROLLER_EXTENT,
      left: 0,
      right: SCROLLER_EXTENT,
      toJSON: (): Record<string, never> => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    };
  },
  definedValue = function definedValue<Value>(value: Value | undefined): Value {
    if (value === undefined) {
      throw new Error("Expected value to be defined");
    }
    return value;
  },
  requiredColumn = function requiredColumn(
    key: string,
  ): NonNullable<ReturnType<typeof getTableColumn>> {
    const column = getTableColumn(key);
    if (!column) {
      throw new Error(`Missing table column: ${key}`);
    }
    return column;
  },
  requireInput = function requireInput(
    element: HTMLInputElement | null,
  ): HTMLInputElement {
    if (!element) {
      throw new Error("Expected input element");
    }
    return element;
  },
  renderAndFlush = function renderAndFlush(
    component: () => JSX.Element,
  ): ReturnType<typeof render> {
    const rendered = render(component);
    flushStagedWrites();
    return rendered;
  },
  mountAndReadView = function mountAndReadView<Value>(
    component: () => JSX.Element,
    read: () => Value | undefined,
  ): Value {
    render(component);
    flushStagedWrites();
    return definedValue(read());
  },
  configureScrollerElement = function configureScrollerElement(
    element: HTMLDivElement | null,
    state: {
      scroller?: HTMLDivElement;
      table?: ReturnType<typeof useNotesTable>;
    },
  ): void {
    if (!element) {
      return;
    }
    element.getBoundingClientRect = (): DOMRect =>
      makeRect(INITIAL_TABLE_WIDTH);
    Object.defineProperties(element, {
      clientWidth: { configurable: true, value: SCROLLER_CLIENT_WIDTH },
      scrollWidth: { configurable: true, value: SCROLLER_SCROLL_WIDTH },
    });
    definedValue(state.table).cursor.scrollRef.current = element;
    state.scroller = element;
  },
  viewStateKey = function viewStateKey(): string | undefined {
    return "collection:1";
  },
  viewStateLoad = function viewStateLoad(): {
    readonly sortDirection: "asc";
    readonly sortKey: undefined;
    readonly visibleColumnKeys: readonly string[];
  } {
    return {
      sortDirection: "asc",
      sortKey: undefined,
      visibleColumnKeys: ["serial"],
    };
  },
  NullScrollProbe = function NullScrollProbe(): JSX.Element {
    const table = useNotesTable({
      allRows: () => [],
      columns: () => tableColumns,
      conditions: () => [],
      hasActiveFilters: () => false,
      rows: () => [],
      searchColumns: () => [],
    });
    return <output>{table.totalColumnCount()}</output>;
  };

describe("table hooks", () => {
  test("derives note view columns, ordering and reorder hints", () => {
    expect.hasAssertions();

    const [notes, setNotes] = createSignal([
        makeNote({ id: 1, serial: "A", tags: [{ id: 1, name: "silver" }] }),
        makeNote({ id: 2, serial: "B" }),
      ]),
      [conditions, setConditions] = createSignal<
        ReturnType<typeof makeCondition>[]
      >([]),
      [sortDirection, setSortDirection] = createSignal<"asc" | "desc">("asc"),
      [sortKey, setSortKey] = createSignal<string | undefined>("id"),
      [visibleColumnKeys, setVisibleColumnKeys] = createSignal([
        "serial",
        "tags",
      ]),
      state: { view?: ReturnType<typeof useNoteView> } = {},
      Probe = function Probe(): JSX.Element {
        state.view = useNoteView({
          conditions,
          notes,
          sortDirection,
          sortKey,
          visibleColumnKeys,
        });
        return (
          <output>
            {state.view
              .orderedNotes()
              .map((note) => note.id)
              .join(",")}
          </output>
        );
      },
      view = mountAndReadView(
        () => <Probe />,
        () => state.view,
      );

    expect(view.visibleColumns().map((column) => column.key)).toContain(
      "serial",
    );
    expect(view.visibleColumns().map((column) => column.key)).not.toContain(
      "serial_hidden",
    );
    expect(view.visibleColumns().map((column) => column.key)).not.toContain(
      "denomination",
    );
    expect(view.searchColumns().map((column) => column.key)).toStrictEqual([
      "catalog_number",
      "serial",
      "tags",
    ]);
    expect(view.lastVisibleDataColumnKey()).toBeUndefined();
    expect(view.reorderRail()).toBe(true);
    expect(view.reorderHint()).toBe(
      "Drag the handle or press Alt+Up/Down to reorder",
    );
    expect(view.rowsPending()).toBe(false);
    expect(view.deferredOrderedNotes().map((note) => note.id)).toStrictEqual([
      1, 2,
    ]);

    setVisibleColumnKeys(["serial"]);
    flushStagedWrites();

    expect(view.lastVisibleDataColumnKey()).toBe("serial");

    setConditions([makeCondition({ field: "serial", value: "A" })]);
    flushStagedWrites();

    expect(view.orderedNotes().map((note) => note.id)).toStrictEqual([1]);
    expect(view.reorderRail()).toBe(false);
    expect(view.reorderHint()).toBe("Clear filters to reorder");

    setConditions([]);
    setSortKey("serial");
    flushStagedWrites();

    expect(view.reorderHint()).toBe("Sort by # ascending to reorder");

    setSortKey("id");
    setSortDirection("desc");
    flushStagedWrites();

    expect(view.reorderHint()).toBe("Sort by # ascending to reorder");

    setSortDirection("asc");
    setNotes([]);
    flushStagedWrites();

    expect(view.reorderHint()).toBeUndefined();
    expect(view.orderedNotes()).toStrictEqual([]);

    setNotes([makeNote({ id: 2 }), makeNote({ id: NOTE_ID_THREE })]);
    flushStagedWrites();

    expect(view.orderedNotes().map((note) => note.id)).toStrictEqual([
      2,
      NOTE_ID_THREE,
    ]);

    setVisibleColumnKeys(tableColumns.map((column) => column.key));
    flushStagedWrites();

    expect(view.lastVisibleDataColumnKey()).toBeUndefined();
  });

  test("connects notes table controller with refs, observer, model and find callbacks", async () => {
    expect.hasAssertions();

    Object.defineProperties(globalThis, {
      ResizeObserver: {
        configurable: true,
        value: fakeResizeObserver,
      },
    });
    const [rows, setRows] = createSignal([
        makeNote({ id: 1, serial: "A" }),
        makeNote({ id: 2, serial: "B" }),
      ]),
      [columns, setColumns] = createSignal(tableColumns),
      [conditions, setConditions] = createSignal<
        ReturnType<typeof makeCondition>[]
      >([]),
      [hasActiveFilters, setHasActiveFilters] = createSignal(false),
      onFocusAnchor = vi.fn<() => void>(),
      onSearchAll = vi.fn<() => void>(),
      measureDependencies = vi.fn<() => readonly unknown[]>(() => [1]),
      state: {
        scroller?: HTMLDivElement;
        table?: ReturnType<typeof useNotesTable>;
      } = {},
      activeRow = document.createElement("tr"),
      Probe = function Probe(): JSX.Element {
        state.table = useNotesTable({
          allRows: rows,
          columns,
          conditions,
          hasActiveFilters,
          indexRows: rows,
          measureDeps: measureDependencies,
          onFocusAnchor,
          onSearchAll,
          rows,
          searchColumns: () => [requiredColumn("serial")],
        });
        return (
          <div
            ref={(element: HTMLDivElement | null): void => {
              configureScrollerElement(element, state);
            }}
          >
            table
          </div>
        );
      },
      rendered = renderAndFlush(() => <Probe />),
      table = definedValue(state.table),
      scroller = definedValue(state.scroller),
      observer = fakeResizeObserver.instances.at(-1);

    expect(table.totalColumnCount()).toBeGreaterThan(0);
    expect(table.rowModelsByNoteId.get(1)).toBeDefined();
    expect(table.rowModelsByNoteId.get(MISSING_NOTE_ID)).toBeUndefined();
    expect(table.columnWidths().serial).toBeGreaterThan(0);
    expect(
      table.tableCellAttributes(requiredColumn("catalog_number")).elementClass,
    ).toContain("sticky");

    observer?.notify();
    flushStagedWrites();

    table.setVScrollVisible(true);
    flushStagedWrites();

    expect(table.vScrollVisible()).toBe(true);
    expect(table.tableWidth()).toBe(INITIAL_TABLE_WIDTH);
    expect(table.columnPan.syncColumnScroll(scroller)).toBe(true);

    flushStagedWrites();

    expect(table.columnPan.columnPanAvailable()).toBe(true);

    expect(observer).toBeDefined();

    scroller.getBoundingClientRect = (): DOMRect =>
      makeRect(UPDATED_TABLE_WIDTH);
    observer?.notify();
    flushStagedWrites();

    expect(table.tableWidth()).toBe(UPDATED_TABLE_WIDTH);

    // Same width branch.
    observer?.notify();
    flushStagedWrites();

    expect(table.tableWidth()).toBe(UPDATED_TABLE_WIDTH);

    // Measure dependency callback.
    table.columnPan.panColumnsBy(PAN_DELTA);
    flushStagedWrites();

    expect(measureDependencies).toHaveBeenCalled();

    // Find open/close focuses row if present, else anchor.
    table.find.open();
    table.find.inputRef.current = document.createElement("input");
    table.find.setQuery("A");
    flushStagedWrites();
    await settle();

    expect(table.find.queryActive()).toBe(true);
    expect(table.find.matches().map((note) => note.id)).toStrictEqual([1]);

    table.find.close();
    flushStagedWrites();

    expect(table.find.isOpen()).toBe(false);

    // Close with no current match calls anchor focus.
    table.find.open();
    table.find.close();
    flushStagedWrites();

    expect(onFocusAnchor).toHaveBeenCalled();

    table.find.searchAll();
    flushStagedWrites();

    expect(onSearchAll).toHaveBeenCalled();

    // Close with active row focuses row.
    activeRow.tabIndex = 0;
    document.body.append(activeRow);
    table.cursor.registerRowElement(2, activeRow);
    table.find.open();
    table.find.setQuery("B");
    flushStagedWrites();
    await settle();

    expect(table.find.matches().map((note) => note.id)).toStrictEqual([2]);

    table.find.close();
    flushStagedWrites();
    activeRow.remove();
    // Rows/columns updates.
    setRows([makeNote({ id: NOTE_ID_THREE, serial: "C" })]);
    setColumns(tableColumns.slice(0, COLUMN_WINDOW_SIZE));
    setConditions([makeCondition({ field: "serial", value: "C" })]);
    setHasActiveFilters(true);
    flushStagedWrites();

    expect(table.rowModelsByNoteId.get(NOTE_ID_THREE)).toBeDefined();

    // Non-empty resize entries defer measurement to a zero-delay task.
    scroller.getBoundingClientRect = (): DOMRect =>
      makeRect(UPDATED_TABLE_WIDTH + PAN_DELTA);
    observer?.notifyEntries([
      { contentRect: { height: 0, width: 0 }, target: scroller },
    ]);
    flushStagedWrites();

    expect(table.tableWidth()).toBe(UPDATED_TABLE_WIDTH);

    await settle();

    expect(table.tableWidth()).toBe(UPDATED_TABLE_WIDTH + PAN_DELTA);

    rendered.unmount();
  });

  test("handles null scroll element in notes table mount", () => {
    expect.hasAssertions();

    render(() => <NullScrollProbe />);
    flushStagedWrites();

    expect(document.querySelector("output")?.textContent).not.toBe("");
  });

  test("find controller supports query matching, stepping, search-all and reset", async () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const callbacks = {
        onCloseFocus: vi.fn<(id: number | undefined) => void>(),
        onRevealMatch: vi.fn<(id: number) => void>(),
        onSearchAll: vi.fn<() => void>(),
      },
      [rows, setRows] = createSignal([
        makeNote({ id: 1, serial: "AB-1" }),
        makeNote({ id: 2, serial: "AB-2" }),
        makeNote({ id: 3, serial: "CD-3" }),
      ]),
      [allRows, setAllRows] = createSignal([
        makeNote({ id: 1, serial: "AB-1" }),
        makeNote({ id: 2, serial: "AB-2" }),
        makeNote({ id: 3, serial: "CD-3" }),
        makeNote({ id: 4, serial: "AB-4" }),
      ]),
      [hasActiveFilters, setHasActiveFilters] = createSignal(false),
      [resetKey, setResetKey] = createSignal<string | undefined>("a"),
      state: { find?: ReturnType<typeof useTableFind> } = {},
      findOptions = function findOptions(): ReturnType<
        Parameters<typeof useTableFind>[0]
      > {
        return {
          allRows: allRows(),
          hasActiveFilters: hasActiveFilters(),
          onCloseFocus: callbacks.onCloseFocus,
          onRevealMatch: callbacks.onRevealMatch,
          onSearchAll: callbacks.onSearchAll,
          resetKey: resetKey(),
          rows: rows(),
          searchColumns: [requiredColumn("serial")],
        };
      },
      Probe = function Probe(): JSX.Element {
        state.find = useTableFind(findOptions);
        return (
          <input
            ref={(element: HTMLInputElement | null): void => {
              definedValue(state.find).inputRef.current = element;
            }}
          />
        );
      },
      rendered = renderAndFlush(() => <Probe />),
      find = definedValue(state.find),
      input = requireInput(rendered.container.querySelector("input")),
      focus = vi.spyOn(input, "focus"),
      select = vi.spyOn(input, "select"),
      openKey = makeKey("f", { ctrlKey: true });

    expect(find.isOpen()).toBe(false);
    expect(find.status()).toBe("");
    expect(find.barProps().query).toBe("");

    // Ctrl+F opens and focuses after frame.
    expect(find.handleShortcut(openKey)).toBe(true);

    flushStagedWrites();

    expect(find.isOpen()).toBe(true);
    expect(openKey.preventDefault).toHaveBeenCalled();

    vi.runAllTimers();

    expect(focus).toHaveBeenCalled();
    expect(select).toHaveBeenCalled();

    // Opening again while open focuses immediately.
    find.open();
    flushStagedWrites();

    expect(focus).toHaveBeenCalledTimes(2);
    // F3 before query no match.
    expect(find.handleShortcut(makeKey("F3"))).toBe(true);
    expect(find.matches()).toStrictEqual([]);

    find.setQuery("AB");
    flushStagedWrites();
    // Pending while deferred differs during same flush? check after settle.
    await resolveStagedWrites();

    expect(find.matches().map((note) => note.id)).toStrictEqual([1, 2]);
    expect(find.status()).toBe(" · Find 1 of 2");
    expect(find.barProps().matchCount).toBe(2);
    expect(find.barProps().canSearchAll).toBe(false);
    expect(callbacks.onRevealMatch).toHaveBeenCalledWith(1);

    // Step forward/back loops.
    expect(find.handleShortcut(makeKey("F3"))).toBe(true);

    flushStagedWrites();

    expect(find.currentIndex()).toBe(1);
    expect(find.currentMatchId()).toBe(2);

    expect(find.handleShortcut(makeKey("F3", { shiftKey: true }))).toBe(true);

    flushStagedWrites();

    expect(find.currentMatchId()).toBe(1);

    // Step when fewer than 2 does nothing.
    find.setQuery("ZZZ");
    flushStagedWrites();
    await resolveStagedWrites();

    expect(find.matches()).toHaveLength(0);
    expect(find.status()).toBe(" · Find no matches");

    find.step(1);
    // Remove current match and when no matches current resets.
    find.setQuery("AB");
    flushStagedWrites();
    await resolveStagedWrites();
    setRows([makeNote({ id: 3, serial: "CD-3" })]);
    flushStagedWrites();

    expect(find.currentMatchId()).toBeUndefined();

    setRows([makeNote({ id: 2, serial: "AB-2" })]);
    flushStagedWrites();

    expect(find.currentMatchId()).toBe(2);

    // CanSearchAll when filters hide matches.
    setHasActiveFilters(true);
    setRows([makeNote({ id: 3, serial: "CD-3" })]);
    find.setQuery("AB");
    flushStagedWrites();
    await resolveStagedWrites();

    expect(find.canSearchAll()).toBe(true);
    expect(find.barProps().canSearchAll).toBe(true);
    expect(find.barProps().filtersActive).toBe(true);

    find.searchAll();
    flushStagedWrites();

    expect(callbacks.onSearchAll).toHaveBeenCalled();

    // Escape closes and focuses current match id.
    find.setQuery("AB");
    flushStagedWrites();
    await resolveStagedWrites();
    // Rows only CD so no match; set rows AB to get match.
    setRows([
      makeNote({ id: 1, serial: "AB-1" }),
      makeNote({ id: 2, serial: "AB-2" }),
    ]);
    flushStagedWrites();

    expect(find.handleShortcut(makeKey("Escape"))).toBe(true);

    flushStagedWrites();

    expect(find.isOpen()).toBe(false);
    expect(callbacks.onCloseFocus).toHaveBeenCalledWith(1);
    expect(find.handleShortcut(makeKey("x"))).toBe(false);

    // Reset key closes open find without invoking reveal.
    find.open();
    flushStagedWrites();
    find.setQuery("AB");
    flushStagedWrites();
    await resolveStagedWrites();
    setResetKey("b");
    flushStagedWrites();

    expect(find.isOpen()).toBe(false);

    setResetKey(undefined);
    flushStagedWrites();
    find.open();
    flushStagedWrites();
    setResetKey(undefined);
    flushStagedWrites();
    // Changed rows remove current match.
    find.setQuery("AB");
    flushStagedWrites();
    await resolveStagedWrites();
    setAllRows([makeNote({ id: NOTE_ID_NINE, serial: "AB-9" })]);
    setRows([makeNote({ id: NOTE_ID_NINE, serial: "AB-9" })]);
    flushStagedWrites();

    expect(find.currentMatchId()).toBe(NOTE_ID_NINE);

    // Close with undefined current match.
    find.setQuery("NONE");
    flushStagedWrites();
    await resolveStagedWrites();
    find.close();
    flushStagedWrites();

    expect(callbacks.onCloseFocus).toHaveBeenLastCalledWith(EMPTY_NOTE_IDS[0]);

    rendered.unmount();
    vi.useRealTimers();
  });

  test("table view state adopts a new key before saving edits", () => {
    expect.hasAssertions();

    const [key, setKey] = createSignal<string | undefined>("collection:1"),
      load = vi
        .fn<Parameters<typeof useTableViewState>[0]["load"]>()
        .mockReturnValueOnce({
          sortDirection: "asc",
          sortKey: undefined,
          visibleColumnKeys: ["serial"],
        })
        .mockReturnValueOnce({
          sortDirection: "asc",
          sortKey: "serial",
          visibleColumnKeys: ["serial"],
        }),
      save = vi.fn<() => void>(),
      state: {
        view?: ReturnType<typeof useTableViewState>;
      } = {},
      Probe = function Probe(): JSX.Element {
        state.view = useTableViewState({
          key,
          load,
          save,
        });
        return <div />;
      },
      rendered = render(() => <Probe />);
    flushStagedWrites();

    expect(definedValue(state.view).state().sortKey).toBeUndefined();

    setKey("collection:2");
    flushStagedWrites();

    expect(definedValue(state.view).state().sortKey).toBe("serial");
    expect(save).not.toHaveBeenCalled();

    definedValue(state.view).setState({
      sortDirection: "desc",
      sortKey: "serial",
      visibleColumnKeys: ["serial"],
    });
    flushStagedWrites();

    expect(save).toHaveBeenCalledWith("collection:2", {
      sortDirection: "desc",
      sortKey: "serial",
      visibleColumnKeys: ["serial"],
    });

    rendered.unmount();
  });

  test("table view state accepts direct replacement values", () => {
    expect.hasAssertions();

    const save = vi.fn<() => void>(),
      state: {
        view?: ReturnType<typeof useTableViewState>;
      } = {},
      Probe = function Probe(): JSX.Element {
        state.view = useTableViewState({
          key: viewStateKey,
          load: viewStateLoad,
          save,
        });
        return <div />;
      };

    render(() => <Probe />);
    flushStagedWrites();
    definedValue(state.view).setState({
      sortDirection: "desc",
      sortKey: "serial",
      visibleColumnKeys: ["serial"],
    });
    flushStagedWrites();

    expect(definedValue(state.view).state()).toStrictEqual({
      sortDirection: "desc",
      sortKey: "serial",
      visibleColumnKeys: ["serial"],
    });
  });
});
