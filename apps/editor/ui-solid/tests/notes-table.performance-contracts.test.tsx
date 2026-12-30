/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, eslint/one-var, eslint/prefer-destructuring, eslint/sort-imports, typescript/no-unnecessary-condition, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-boolean-expressions, unicorn-js/consistent-arrow-return-style, unicorn/consistent-function-scoping, unicorn/no-array-sort, unicorn-js/prefer-continue, unicorn-js/prefer-scoped-selector, vitest/max-expects, vitest/padding-around-all -- Performance contract tests observe DOM mutations and row derivations through the real collection screen and windowed virtualizer stand-in. */
import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "./support/solid-testing-library";
import CollectionScreen from "../src/components/collection-screen";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import performanceRowsModule from "../src/lib/performance-rows";
import requireElement from "./support/dom";
import routesModule from "../src/lib/routes";
import solidHarness from "./support/solid-harness";
import solidWindowedVirtualizerModule from "./support/solid-windowed-virtualizer";
import toastModule from "../src/components/toast";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});
vi.mock("../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./support/solid-windowed-virtualizer");
  return {
    default: virtualizerModule.makeWindowedVirtualizer(),
  };
});

const { getCollections, getNotes, getTags } = apiModule,
  { CollectionsProvider } = collectionsModule,
  { ToastProvider } = toastModule,
  { CATALOG_ROUTES } = routesModule,
  { makeCollection, makeImage, makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  { stats: virtualizerStats } = solidWindowedVirtualizerModule,
  { PERF_ROWS_KEY } = performanceRowsModule,
  ROW_COUNT = 60,
  ROW_HEIGHT = 45,
  SCROLL_TICK_ROWS = 2,
  notes = function notes(): readonly ReturnType<typeof makeNote>[] {
    return Array.from({ length: ROW_COUNT }, (_, index) => {
      const id = index + 1;
      return makeNote({
        collection_id: 1,
        denomination: `NOTE-${String(id)}`,
        display_order: id,
        id,
        images: [
          makeImage({
            localPath: `/api/images/notes/${String(id)}/front-thumbnail.png`,
            type: "front",
            variant: "thumbnail",
          }),
        ],
        serial: `SER-${String(id)}`,
      });
    });
  },
  currentRowSet = function currentRowSet(): Set<number> {
    const existing = (
      globalThis as typeof globalThis & Record<string, unknown>
    )[PERF_ROWS_KEY];
    if (existing instanceof Set) {
      return existing as Set<number>;
    }
    const created = new Set<number>();
    Reflect.set(globalThis, PERF_ROWS_KEY, created);
    return created;
  },
  settle = async function settle(): Promise<void> {
    await resolveStagedWrites();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    await resolveStagedWrites();
    flushStagedWrites();
  },
  flushFrame = async function flushFrame(): Promise<void> {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
    await settle();
  },
  renderCollection = function renderCollection(): ReturnType<typeof render> {
    const Page = function Page(): JSX.Element {
        return (
          <ToastProvider>
            <CollectionsProvider>
              <CollectionScreen mode="view" />
            </CollectionsProvider>
          </ToastProvider>
        );
      },
      Router = createRouter({
        history: memoryHistory(CATALOG_ROUTES.collection(1)),
        routes: defineRoutes([
          { component: Page, path: "/catalog/collections/:id/view" },
        ]),
        scrollRestoration: false,
      });
    return render(() => (
      <Router>
        {(
          routeProperties: Readonly<{
            readonly children?: ReadonlyContent;
          }>,
        ) => {
          const content = <>{routeProperties.children}</>;
          return content;
        }}
      </Router>
    ));
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    virtualizerStats.measureElementCalls = 0;
    virtualizerStats.renders = 0;
    virtualizerStats.windowUpdates = 0;
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Test", note_count: ROW_COUNT }),
        makeCollection({ id: 2, name: "Other", note_count: 0 }),
      ],
    });
    vi.mocked(getNotes).mockResolvedValue({ notes: notes() });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    currentRowSet().clear();
  },
  cleanup = function cleanup(): void {
    Reflect.deleteProperty(globalThis, PERF_ROWS_KEY);
    vi.unstubAllGlobals();
  },
  setupLoaded = async function setupLoaded(): Promise<{
    readonly container: HTMLElement;
    readonly rows: Set<number>;
  }> {
    setupTest();
    const { container } = renderCollection();
    await settle();
    flushStagedWrites();
    const scroller = container.querySelector(".table-scroll-x");
    if (scroller) {
      for (const observer of fakeResizeObserver.instances) {
        if (observer.observed.includes(scroller)) {
          observer.notify();
        }
      }
    }
    flushStagedWrites();
    await screen.findByText("NOTE-1");
    flushStagedWrites();
    await settle();
    flushStagedWrites();
    return { container, rows: currentRowSet() };
  },
  rowElements = function rowElements(
    container: HTMLElement,
  ): readonly HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        "tbody tr.table-row-link",
      ),
    ];
  },
  observeRows = function observeRows(container: HTMLElement): {
    readonly observer: MutationObserver;
    readonly records: MutationRecord[];
  } {
    const records: MutationRecord[] = [],
      observer = new MutationObserver((nextRecords) => {
        records.push(...nextRecords);
      });
    observer.observe(container.querySelector("tbody") ?? container, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    return { observer, records };
  },
  mutatedRowCount = function mutatedRowCount(
    records: readonly MutationRecord[],
  ): number {
    const elements = new Set<Element>();
    for (const record of records) {
      const target =
        record.target instanceof Element
          ? record.target
          : record.target.parentElement;
      const row = target?.closest("tr.table-row-link");
      if (row) {
        elements.add(row);
      }
      for (const node of record.addedNodes) {
        if (node instanceof Element) {
          const added = node.matches("tr.table-row-link")
            ? node
            : node.querySelector("tr.table-row-link");
          if (added) {
            elements.add(added);
          }
        }
      }
    }
    return elements.size;
  },
  runFilterDraftContract =
    async function runFilterDraftContract(): Promise<void> {
      const { container, rows } = await setupLoaded(),
        input = screen.getByRole("searchbox", { name: "Filter Catalog" });
      input.focus();
      flushStagedWrites();
      rows.clear();
      const { observer, records } = observeRows(container);

      fireEvent.input(input, { target: { value: "N" } });
      fireEvent.input(input, { target: { value: "NO" } });
      fireEvent.input(input, { target: { value: "NOT" } });
      flushStagedWrites();
      await settle();
      observer.disconnect();

      expect(records).toHaveLength(0);
      expect([...rows]).toStrictEqual([]);
    },
  runCursorContract = async function runCursorContract(): Promise<void> {
    const { rows } = await setupLoaded(),
      allRows = rowElements(document.body),
      firstRow = allRows[0],
      secondRow = allRows[1];
    if (!firstRow || !secondRow) {
      throw new Error("Expected at least two rows.");
    }
    firstRow.focus();
    flushStagedWrites();
    rows.clear();
    const { observer, records } = observeRows(document.body);

    fireEvent.keyDown(firstRow, { key: "ArrowDown" });
    flushStagedWrites();
    await settle();
    observer.disconnect();

    expect(document.activeElement).toBe(secondRow);
    expect(mutatedRowCount(records)).toBeLessThanOrEqual(2);
    expect(rows.size).toBeLessThanOrEqual(2);
    expect(rows.has(1)).toBe(true);
    expect(rows.has(2)).toBe(true);
  },
  runCheckboxContract = async function runCheckboxContract(): Promise<void> {
    const { container, rows } = await setupLoaded();
    rows.clear();
    const { observer, records } = observeRows(container);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select NOTE-2" }));
    flushStagedWrites();
    await settle();
    observer.disconnect();

    expect(mutatedRowCount(records)).toBeLessThanOrEqual(1);
    expect([...rows].sort((left, right) => left - right)).toStrictEqual([2]);
  },
  runDragContract = async function runDragContract(): Promise<void> {
    const { container, rows } = await setupLoaded(),
      handle = screen.getByRole("button", { name: "Reorder NOTE-1" }),
      target = requireElement(
        screen.getByRole("checkbox", { name: "Select NOTE-2" }).closest("tr"),
      ),
      transfer = {
        effectAllowed: "",
        setData: vi.fn(),
        setDragImage: vi.fn(),
      },
      dragStart = new Event("dragstart", {
        bubbles: true,
        cancelable: true,
      });
    Object.defineProperty(dragStart, "dataTransfer", { value: transfer });
    handle.dispatchEvent(dragStart);
    flushStagedWrites();
    await settle();

    expect(
      container.querySelectorAll(".table-drop-placeholder-row"),
    ).toHaveLength(1);
    rows.clear();
    const { observer, records } = observeRows(container);

    const dragOver = new Event("dragover", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(dragOver, "clientY", { value: 0 });
    Object.defineProperties(target, {
      getBoundingClientRect: {
        configurable: true,
        value: () => ({
          bottom: 90,
          height: 45,
          left: 0,
          right: 200,
          top: 45,
          width: 200,
          x: 0,
          y: 45,
        }),
      },
    });
    target.dispatchEvent(dragOver);
    flushStagedWrites();
    await settle();
    observer.disconnect();

    expect(mutatedRowCount(records)).toBeLessThanOrEqual(2);
    expect([...rows].sort((left, right) => left - right)).toStrictEqual([1, 2]);

    fireEvent.dragEnd(handle);
    flushStagedWrites();
    await settle();

    expect(
      container.querySelectorAll(".table-drop-placeholder-row"),
    ).toHaveLength(0);
  },
  runHoverPreviewContract =
    async function runHoverPreviewContract(): Promise<void> {
      const { container, rows } = await setupLoaded(),
        thumb = screen.getByAltText("NOTE-1 front"),
        wrap = requireElement(thumb.parentElement),
        { observer, records } = observeRows(container);
      rows.clear();
      fireEvent.mouseEnter(wrap);
      flushStagedWrites();
      const preview = requireElement(
        document.querySelector(".table-thumb-preview.is-visible"),
      );
      expect(preview.parentElement).toBe(document.body);
      expect(preview.querySelector("img")?.getAttribute("src")).toBe(
        "/api/images/notes/1/front-thumbnail.png",
      );
      expect(preview.style.transform).not.toBe("translate(-9999px, -9999px)");
      observer.disconnect();
      expect(records).toHaveLength(0);
      expect(rows.size).toBe(0);
      fireEvent.mouseLeave(wrap);
      flushStagedWrites();
      expect(document.querySelector(".table-thumb-preview")).toBeNull();
      fireEvent.focus(wrap);
      flushStagedWrites();
      expect(
        document.querySelector(".table-thumb-preview.is-visible"),
      ).not.toBeNull();
      const inner = document.createElement("span");
      wrap.append(inner);
      fireEvent.blur(wrap, { relatedTarget: inner });
      flushStagedWrites();
      expect(
        document.querySelector(".table-thumb-preview.is-visible"),
      ).not.toBeNull();
      fireEvent.blur(wrap, { relatedTarget: document.body });
      flushStagedWrites();
      expect(document.querySelector(".table-thumb-preview")).toBeNull();
      inner.remove();
      fireEvent.mouseEnter(wrap);
      flushStagedWrites();
      fireEvent.error(
        requireElement(document.querySelector(".table-thumb-preview img")),
      );
      flushStagedWrites();
      expect(document.querySelector(".table-thumb-preview")).toBeNull();
      fireEvent.mouseEnter(wrap);
      flushStagedWrites();
      const scroller = requireElement(
        container.querySelector(".table-scroll-x"),
      );
      Object.defineProperties(scroller, {
        clientHeight: { configurable: true, value: 600 },
        scrollHeight: {
          configurable: true,
          value: ROW_COUNT * ROW_HEIGHT,
        },
        scrollTop: { configurable: true, value: 0, writable: true },
      });
      Reflect.set(scroller, "scrollTop", ROW_COUNT * ROW_HEIGHT);
      scroller.dispatchEvent(new Event("scroll"));
      flushStagedWrites();
      await flushFrame();
      expect(document.querySelector(".table-thumb-preview")).toBeNull();
    },
  runScrollContract = async function runScrollContract(): Promise<void> {
    const { container, rows } = await setupLoaded(),
      scroller = container.querySelector<HTMLElement>(".table-scroll-x");
    if (!scroller) {
      throw new Error("Missing table scroller.");
    }
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 600 },
      scrollHeight: {
        configurable: true,
        value: ROW_COUNT * ROW_HEIGHT,
      },
      scrollTop: { configurable: true, value: 0, writable: true },
    });
    scroller.dispatchEvent(new Event("scroll"));
    await flushFrame();
    const beforeRows = rowElements(container),
      firstRowBefore = beforeRows[0],
      secondRowBefore = beforeRows[1],
      { observer, records } = observeRows(container);
    rows.clear();
    virtualizerStats.windowUpdates = 0;
    virtualizerStats.measureElementCalls = 0;

    Reflect.set(scroller, "scrollTop", SCROLL_TICK_ROWS * ROW_HEIGHT);
    scroller.dispatchEvent(new Event("scroll"));
    flushStagedWrites();
    await settle();
    observer.disconnect();

    const addedRows = records.flatMap((record) =>
        [...record.addedNodes].filter(
          (node): node is HTMLTableRowElement =>
            node instanceof HTMLTableRowElement &&
            node.matches("tr.table-row-link"),
        ),
      ),
      afterRows = rowElements(container);

    expect(addedRows.length).toBeLessThanOrEqual(SCROLL_TICK_ROWS);
    expect(afterRows[0]).toBe(firstRowBefore);
    expect(afterRows[1]).toBe(secondRowBefore);
    expect(virtualizerStats.windowUpdates).toBe(1);
    expect(virtualizerStats.measureElementCalls).toBe(0);
    expect(rows.size).toBeLessThanOrEqual(SCROLL_TICK_ROWS);
    expect(rows.has(1)).toBe(false);
  };

describe("notes table performance contracts", () => {
  test("filter draft keystrokes leave rows and their derivations untouched", async () => {
    expect.hasAssertions();
    try {
      await runFilterDraftContract();
    } finally {
      cleanup();
    }
  });

  test("a cursor move derives and mutates at most two rows", async () => {
    expect.hasAssertions();
    try {
      await runCursorContract();
    } finally {
      cleanup();
    }
  });

  test("ticking a checkbox derives only the selected row", async () => {
    expect.hasAssertions();
    try {
      await runCheckboxContract();
    } finally {
      cleanup();
    }
  });

  test("dragging over a row derives only the dragged and target rows", async () => {
    expect.hasAssertions();
    try {
      await runDragContract();
    } finally {
      cleanup();
    }
  });

  test("hovering a thumbnail opens its preview without deriving rows", async () => {
    expect.hasAssertions();
    try {
      await runHoverPreviewContract();
    } finally {
      cleanup();
    }
  });

  test("a scroll tick updates the window once and only adds entering rows", async () => {
    expect.hasAssertions();
    try {
      await runScrollContract();
    } finally {
      cleanup();
    }
  });
});
