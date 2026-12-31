/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, vitest/max-expects, eslint/sort-imports, eslint/arrow-body-style, typescript/explicit-function-return-type, unicorn/no-null, eslint/no-magic-numbers, vitest/padding-around-all, vitest/no-conditional-in-test, unicorn-js/consistent-arrow-return-style, unicorn-js/try-complexity -- Notes table view branch tests capture child props and drive rail measurement. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import NotesTableView from "../src/components/notes-table-view";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import imagePreloadCacheModule from "../src/lib/image-preload-cache";
import renderInRouter from "./support/render-in-router";
import tableColumnsModule from "../src/lib/table-columns";
import solidHarness from "./support/solid-harness";

const captured = vi.hoisted(() => {
  return {
    card: undefined as Record<string, unknown> | undefined,
    surface: undefined as Record<string, unknown> | undefined,
    railWidth: 120,
    railElement: undefined as HTMLElement | undefined,
  };
});

vi.mock("../src/components/table-card", () => {
  return {
    default: (
      properties: Readonly<{
        readonly children?: JSX.Element;
        readonly railActions?: JSX.Element;
        readonly railActionsRef?: { current: unknown };
        readonly railControls?: JSX.Element;
        readonly shortcuts?: JSX.Element;
      }>,
    ): JSX.Element => {
      captured.card = properties as unknown as Record<string, unknown>;
      if (properties.railActionsRef !== undefined) {
        const element = document.createElement("div");
        element.getBoundingClientRect = (): DOMRect => ({
          bottom: 20,
          height: 20,
          left: 0,
          right: captured.railWidth,
          toJSON: () => ({}),
          top: 0,
          width: captured.railWidth,
          x: 0,
          y: 0,
        });
        captured.railElement = element;
        properties.railActionsRef.current = element;
      }
      return (
        <div>
          {properties.shortcuts}
          {properties.railControls}
          {properties.railActions}
          {properties.children}
        </div>
      );
    },
  };
});
vi.mock("../src/components/table-surface", () => {
  return {
    default: (properties: Record<string, unknown>): JSX.Element => {
      captured.surface = properties;
      return <div data-testid="table-surface" />;
    },
  };
});
vi.mock("../src/components/table-filter-bar", () => {
  return {
    default: (): JSX.Element => <div data-testid="table-filter-bar" />,
  };
});

const { tableColumns } = tableColumnsModule,
  { makeImage, makeNote } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  noop = function noop(): void {
    return;
  },
  RailDraft = function RailDraft(): JSX.Element {
    const [draft, setDraft] = createSignal("");
    return (
      <input
        aria-label="Rail draft"
        onInput={(event): void => {
          setDraft(event.currentTarget.value);
        }}
        value={draft()}
      />
    );
  },
  makeRect = function makeRect(top: number, bottom: number): () => DOMRect {
    return (): DOMRect => ({
      bottom,
      height: bottom - top,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top,
      width: 1000,
      x: 0,
      y: top,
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
  makeProperties = function makeProperties(
    overrides: Readonly<Record<string, unknown>> = {},
  ) {
    const scrollHandlers = {
        onClickCapture: noop,
        onLostPointerCapture: noop,
        onMouseDown: noop,
        onPointerCancel: noop,
        onPointerDown: noop,
        onPointerMove: noop,
        onPointerUp: noop,
      },
      table = {
        columnPan: {
          columnPanAvailable: (): boolean => false,
          handleColumnPanClickCapture: noop,
          handleColumnPanMouseDown: noop,
          handleColumnPanPointerDown: noop,
          handleColumnPanPointerEnd: noop,
          handleColumnPanPointerMove: noop,
          panColumnsBy: (): boolean => false,
          panColumnsToEdge: (): boolean => false,
          resetColumnScroll: noop,
          scrollHandlers,
          syncColumnScroll: (): boolean => false,
        },
        columnWidths: (): Readonly<Record<string, number>> => ({}),
        cursor: {
          activeNoteId: (): undefined => undefined,
          bottomSpacerHeight: (): number => 0,
          focusFirstRow: noop,
          focusLastRow: noop,
          pageRows: noop,
          rowElementMapRef: { current: new Map() },
          scrollRef: { current: null },
          topSpacerHeight: (): number => 0,
          virtualRows: (): readonly unknown[] => [],
        },
        find: {
          barProps: (): Readonly<Record<string, unknown>> => ({}),
          currentMatchId: (): undefined => undefined,
          isOpen: (): boolean => false,
          marksByNoteId: (): ReadonlyMap<number, unknown> => new Map(),
          open: noop,
        },
        rowModelsByNoteId: {
          get: (): undefined => undefined,
        },
        setVScrollVisible: noop,
        tableCellAttributes: (): Readonly<Record<string, unknown>> => ({}),
        tableWidth: (): number | undefined => 900,
        totalColumnCount: (): number => tableColumns.length,
        vScrollVisible: (): boolean => false,
      } as unknown as Parameters<typeof NotesTableView>[0]["table"];
    return {
      canMove: false,
      canReorder: false,
      canResetView: true,
      columns: tableColumns,
      conditions: [],
      dragStateRef: {
        current: { draggedNoteId: undefined, dropTarget: undefined },
      },
      emptyContent: <div>empty</div>,
      emptyView: true,
      filterBarHandleRef: { current: null },
      focusAnchorRef: { current: null },
      footerSummary: "summary",
      handlers: makeHandlers(),
      hideableColumns: tableColumns.filter((column) => column.hideable),
      lastVisibleDataColumnKey: undefined,
      loading: false,
      notes: [],
      onCloseShortcuts: noop,
      onConditionsChange: noop,
      onFirstRow: noop,
      onResetView: vi.fn(),
      onReorder: noop,
      onToggleColumn: noop,
      railStart: <span>rail-start</span>,
      reorderRail: false,
      rowsPending: false,
      searchColumns: tableColumns,
      selectAllRef: { current: null },
      selectedIdSet: new Set<number>(),
      shellRef: { current: null },
      showShortcutsHelp: false,
      showToolbar: true,
      sortDirection: "asc" as const,
      sortKey: undefined,
      table,
      tagNames: [],
      toggleAllVisible: noop,
      toggleSort: noop,
      visibleColumnKeys: [],
      ...overrides,
    };
  };

describe("notes table view branches", () => {
  test("reserves bulk-bar space only while rows are selected", () => {
    expect.hasAssertions();
    const bulkBar = <div>bulk actions</div>,
      unselected = renderInRouter(() => (
        <NotesTableView
          {...makeProperties({ bulkBar, selectedIdSet: new Set<number>() })}
        />
      ));
    flushStagedWrites();

    expect(
      (captured.surface as { readonly bulkBarOpen: boolean }).bulkBarOpen,
    ).toBe(false);

    unselected.unmount();

    const selected = renderInRouter(() => (
      <NotesTableView
        {...makeProperties({ bulkBar, selectedIdSet: new Set<number>([1]) })}
      />
    ));
    flushStagedWrites();

    expect(
      (captured.surface as { readonly bulkBarOpen: boolean }).bulkBarOpen,
    ).toBe(true);

    selected.unmount();
  });

  test("resolves row elements, hides rail chrome, and handles compact reset", () => {
    expect.hasAssertions();
    captured.railWidth = 120;
    const properties = makeProperties();
    const rendered = renderInRouter(() => <NotesTableView {...properties} />);
    flushStagedWrites();
    const surface = captured.surface as {
      readonly rowElementFor: (noteId: number) => unknown;
    };
    expect(surface.rowElementFor(1)).toBeUndefined();

    // Compact overflow menu forwards reset.
    fireEvent.click(screen.getByRole("button", { name: "View options" }));
    flushStagedWrites();
    const reset = document.querySelector<HTMLButtonElement>(
      ".table-overflow-reset",
    );
    if (!reset) {
      throw new Error("Expected an overflow reset button");
    }
    fireEvent.click(reset);
    flushStagedWrites();
    expect(properties.onResetView).toHaveBeenCalledTimes(1);
    rendered.unmount();

    const hidden = renderInRouter(() => (
      <NotesTableView {...makeProperties({ showToolbar: false })} />
    ));
    flushStagedWrites();
    const card = captured.card as {
      readonly railActions?: unknown;
      readonly railControls?: unknown;
    };
    expect(card.railActions).toBeUndefined();
    expect(card.railControls).toBeUndefined();
    hidden.unmount();
  });

  test("keeps rail controls mounted while shortcuts help is open", () => {
    expect.hasAssertions();
    const [showShortcutsHelp, setShowShortcutsHelp] = createSignal(false);
    const rendered = renderInRouter(() => (
      <NotesTableView
        {...makeProperties({
          railStart: <RailDraft />,
          showShortcutsHelp: showShortcutsHelp(),
        })}
      />
    ));
    flushStagedWrites();
    const input = screen.getByRole("textbox", { name: "Rail draft" });
    fireEvent.input(input, { target: { value: "draft value" } });
    flushStagedWrites();

    setShowShortcutsHelp(true);
    flushStagedWrites();

    const card = captured.card as {
      readonly railActions?: unknown;
      readonly railControls?: unknown;
    };
    expect(card.railActions).toBeDefined();
    expect(card.railControls).toBeDefined();
    expect(screen.getByRole("textbox", { name: "Rail draft" })).toHaveValue(
      "draft value",
    );
    rendered.unmount();
  });

  test("auto-scrolls table rows while dragging near the shell edges", () => {
    expect.hasAssertions();
    const properties = makeProperties(),
      scroller = document.createElement("div"),
      shell = document.createElement("div");
    scroller.scrollTop = 200;
    scroller.getBoundingClientRect = makeRect(160, 560);
    shell.getBoundingClientRect = makeRect(100, 600);
    properties.table.cursor.scrollRef.current = scroller;
    Reflect.set(properties.shellRef, "current", shell);
    (
      properties.dragStateRef as LockedReferenceObject<TableViewTypes.DragState>
    ).current = {
      draggedNoteId: 1,
      dropTarget: undefined,
    };
    const rendered = renderInRouter(() => <NotesTableView {...properties} />);
    flushStagedWrites();
    const card = captured.card as {
      readonly onDragOver?: (event: { readonly clientY: number }) => void;
    };
    if (!card.onDragOver) {
      throw new Error("Expected TableCard to receive onDragOver");
    }

    card.onDragOver({ clientY: 590 });
    expect(scroller.scrollTop).toBeGreaterThan(200);

    scroller.scrollTop = 200;
    card.onDragOver({ clientY: 160 });
    expect(scroller.scrollTop).toBeLessThan(200);

    scroller.scrollTop = 200;
    card.onDragOver({ clientY: 350 });
    expect(scroller.scrollTop).toBe(200);
    rendered.unmount();
  });

  test("pockets stable and missing rail measurements from observers", () => {
    expect.hasAssertions();
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    fakeResizeObserver.instances.length = 0;
    captured.railWidth = 150;
    const rendered = renderInRouter(() => (
      <NotesTableView {...makeProperties()} />
    ));
    flushStagedWrites();
    const observer = fakeResizeObserver.instances.at(-1);
    if (!observer) {
      throw new Error("Expected a ResizeObserver for the rail actions");
    }
    const card = captured.card as {
      readonly railActionsRef?: { current: unknown };
    };
    expect(observer.observed).toHaveLength(1);
    // Same width takes the stable branch.
    observer.notify();
    flushStagedWrites();
    // Clearing the ref takes the missing-node branch.
    if (card.railActionsRef) {
      card.railActionsRef.current = undefined;
    }
    expect(() => {
      observer.notify();
      flushStagedWrites();
    }).not.toThrow();
    rendered.unmount();
  });
  test("pauses thumbnail loading during scroll and resumes after idle", () => {
    expect.hasAssertions();
    vi.useFakeTimers();
    try {
      const rendered = renderInRouter(() => (
          <NotesTableView {...makeProperties()} />
        )),
        surface = captured.surface as {
          readonly onScrollStart: () => void;
          readonly thumbnailsPaused?: boolean;
        };
      surface.onScrollStart();
      flushStagedWrites();
      expect(surface.thumbnailsPaused).toBe(true);
      vi.advanceTimersByTime(50);
      surface.onScrollStart();
      vi.advanceTimersByTime(50);
      flushStagedWrites();
      expect(surface.thumbnailsPaused).toBe(true);
      vi.advanceTimersByTime(50);
      flushStagedWrites();
      expect(surface.thumbnailsPaused).toBe(false);
      surface.onScrollStart();
      rendered.unmount();
      vi.advanceTimersByTime(100);
    } finally {
      vi.useRealTimers();
    }
  });
  test("preloads a small thumbnail lookahead after scrolling stops", () => {
    expect.hasAssertions();
    vi.useFakeTimers();
    const idleCallbacks: (() => void)[] = [];
    class FakeImage extends EventTarget {
      public decoding = "";
      public fetchPriority = "";
      public src = "";
    }
    vi.stubGlobal("Image", FakeImage);
    vi.stubGlobal("requestIdleCallback", (callback: () => void) => {
      idleCallbacks.push(callback);
      return idleCallbacks.length;
    });
    vi.stubGlobal("cancelIdleCallback", noop);
    try {
      const notes = [1, 2, 3, 4, 5, 6].map((id) =>
          makeNote({
            id,
            images: [
              makeImage({
                localPath: `/api/images/notes/lookahead-${String(id)}.jpg`,
                type: "front",
                variant: "thumbnail",
              }),
            ],
          }),
        ),
        scroller = document.createElement("div"),
        properties = makeProperties();
      let scrollTop = 500;
      Object.defineProperty(scroller, "scrollTop", {
        configurable: true,
        get: (): number => scrollTop,
        set: (value: number): void => {
          scrollTop = value;
        },
      });
      const table = {
          ...properties.table,
          cursor: {
            ...properties.table.cursor,
            scrollRef: { current: scroller },
            virtualRows: (): readonly { readonly index: number }[] => [
              { index: 1 },
              { index: 2 },
            ],
          },
        } as unknown as Parameters<typeof NotesTableView>[0]["table"],
        rendered = renderInRouter(() => (
          <NotesTableView {...properties} notes={notes} table={table} />
        )),
        surface = captured.surface as {
          readonly onScrollStart: () => void;
        };
      flushStagedWrites();
      vi.advanceTimersByTime(20);
      flushStagedWrites();
      expect(idleCallbacks).toHaveLength(0);
      scroller.scrollTop = 480;
      surface.onScrollStart();
      flushStagedWrites();
      vi.advanceTimersByTime(100);
      flushStagedWrites();
      expect(idleCallbacks.length).toBeGreaterThanOrEqual(1);
      idleCallbacks.pop()?.();
      expect(
        imagePreloadCacheModule.getPreloadedImage({
          cache: "thumbnail",
          source: "/api/images/notes/lookahead-1.jpg",
        }),
      ).toBeDefined();
      expect(
        imagePreloadCacheModule.getPreloadedImage({
          cache: "thumbnail",
          source: "/api/images/notes/lookahead-4.jpg",
        }),
      ).toBeUndefined();
      scroller.scrollTop = 620;
      surface.onScrollStart();
      flushStagedWrites();
      vi.advanceTimersByTime(100);
      flushStagedWrites();
      expect(idleCallbacks.length).toBeGreaterThanOrEqual(1);
      idleCallbacks.pop()?.();
      expect(
        imagePreloadCacheModule.getPreloadedImage({
          cache: "thumbnail",
          source: "/api/images/notes/lookahead-4.jpg",
        }),
      ).toBeDefined();
      expect(
        imagePreloadCacheModule.getPreloadedImage({
          cache: "thumbnail",
          source: "/api/images/notes/lookahead-6.jpg",
        }),
      ).toBeDefined();
      expect(
        imagePreloadCacheModule.getPreloadedImage({
          cache: "thumbnail",
          source: "/api/images/notes/lookahead-3.jpg",
        }),
      ).toBeUndefined();
      rendered.unmount();
      vi.advanceTimersByTime(100);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
