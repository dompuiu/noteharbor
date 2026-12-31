/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Shared table component tests drive DOM events, focus and scroll metrics directly. */
import { type Mock, describe, expect, test, vi } from "vitest";
import { type Setter, createSignal } from "solid-js";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import TableBulkBar from "../src/components/table-bulk-bar";
import TableEmptyContent from "../src/components/table-empty-content";
import TableFindBar from "../src/components/table-find-bar";
import TableScrollbar from "../src/components/table-scrollbar";
import fakeResizeObserver from "./support/fake-resize-observer";
import noop from "./support/noop";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";
import tableLoadBodiesModule from "../src/components/table-load-bodies";

interface ScrollbarHarness {
  readonly frames: FrameRequestCallback[];
  readonly metrics: ScrollbarMetrics;
  readonly onFirstRow: Mock;
  readonly onLastRow: Mock;
  readonly onPage: Mock;
  readonly onVisibleChange: Mock;
  readonly reads: ScrollbarReads;
  readonly rendered: ReturnType<typeof render>;
  readonly scroller: HTMLDivElement;
  readonly scrollReference: { current: LockedHTMLDivElement | null };
  readonly setLoading: Setter<boolean>;
  readonly setRowCount: Setter<number>;
}

interface ScrollbarMetrics {
  clientHeight: number;
  scrollHeight: number;
}

interface ScrollbarReads {
  clientHeight: number;
  header: number;
  scrollHeight: number;
}

const { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  DEFAULT_ROW_COUNT = 10,
  FILTERED_NOTE_COUNT = 4,
  SCROLLBAR_HEADER_HEIGHT = 30,
  SCROLL_TOP_BASE = 400,
  UPDATED_ROW_COUNT = 4,
  SCROLL_TOP_AFTER_STEP = 445,
  isEnabledButton = function isEnabledButton(button: HTMLElement): boolean {
    return button.tabIndex !== -1 && !button.hasAttribute("disabled");
  },
  enabledButtons = function enabledButtons(): HTMLElement[] {
    return screen
      .getAllByRole("button")
      .filter((button: HTMLElement): boolean => isEnabledButton(button));
  },
  lastEnabledButton = function lastEnabledButton(): HTMLElement {
    return requireElement(enabledButtons().at(-1));
  },
  findBarSearchbox = function findBarSearchbox(): HTMLElement {
    return screen.getByRole("searchbox", {
      name: "Find notes in this view",
    });
  },
  verticalScrollbar = function verticalScrollbar(): HTMLElement {
    return screen.getByRole("scrollbar", {
      name: "Scroll notes table vertically",
    });
  },
  scrollbarTrack = function scrollbarTrack(): HTMLElement {
    return requireElement(verticalScrollbar().parentElement);
  },
  missingButton = function missingButton(): HTMLButtonElement | null {
    return document.querySelector<HTMLButtonElement>(".missing-button");
  },
  missingDiv = function missingDiv(): HTMLDivElement | null {
    return document.querySelector<HTMLDivElement>(".missing-div");
  },
  missingInput = function missingInput(): HTMLInputElement | null {
    return document.querySelector<HTMLInputElement>(".missing-input");
  },
  missingQuery = function missingQuery(): Element | null {
    return document.querySelector(".missing-selector");
  },
  scrollerQuery = function scrollerQuery(
    header: HTMLElement,
  ): (selector: string) => Element | null {
    return (selector: string): Element | null => {
      if (selector === "thead") {
        return header;
      }
      return missingQuery();
    };
  },
  mockAnimationFrames = function mockAnimationFrames(): FrameRequestCallback[] {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(
      (callback) => {
        frames.push(callback);
        return frames.length;
      },
    );
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(noop);
    return frames;
  },
  prepareScrollbarDom = function prepareScrollbarDom(
    metrics: ScrollbarMetrics,
  ): { readonly reads: ScrollbarReads; readonly scroller: HTMLDivElement } {
    const scroller = document.createElement("div"),
      header = document.createElement("thead"),
      reads: ScrollbarReads = { clientHeight: 0, header: 0, scrollHeight: 0 };
    Object.defineProperties(scroller, {
      clientHeight: {
        configurable: true,
        get: () => {
          reads.clientHeight += 1;
          return metrics.clientHeight;
        },
      },
      scrollHeight: {
        configurable: true,
        get: () => {
          reads.scrollHeight += 1;
          return metrics.scrollHeight;
        },
        set: (value: number) => {
          metrics.scrollHeight = value;
        },
      },
    });
    Object.defineProperty(header, "offsetHeight", {
      configurable: true,
      get: () => {
        reads.header += 1;
        return SCROLLBAR_HEADER_HEIGHT;
      },
    });
    // oxlint-disable-next-line typescript/no-deprecated -- jsdom querySelector override exercises header lookup.
    scroller.querySelector = scrollerQuery(header);
    scroller.scrollTop = 0;
    document.body.append(scroller);
    return { reads, scroller };
  },
  ScrollbarProbe = function ScrollbarProbe(properties: {
    readonly loading: () => boolean;
    readonly onFirstRow: () => void;
    readonly onLastRow: () => void;
    readonly onPage: (direction: number) => void;
    readonly onVisibleChange: (isVisible: boolean) => void;
    readonly rowCount: () => number;
    readonly scrollReference: { current: LockedHTMLDivElement | null };
  }): JSX.Element {
    return (
      <TableScrollbar
        ariaControls="table-scroll-1"
        loading={properties.loading}
        onFirstRow={properties.onFirstRow}
        onLastRow={properties.onLastRow}
        onPage={properties.onPage}
        onVisibleChange={properties.onVisibleChange}
        rowCount={properties.rowCount}
        rowHeight={45}
        scrollRef={properties.scrollReference}
      />
    );
  },
  renderScrollbarHarness = function renderScrollbarHarness(): ScrollbarHarness {
    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    const metrics: ScrollbarMetrics = { clientHeight: 200, scrollHeight: 1000 },
      frames = mockAnimationFrames(),
      [loading, setLoading] = createSignal(false),
      [rowCount, setRowCount] = createSignal(DEFAULT_ROW_COUNT),
      onVisibleChange = vi.fn<(isVisible: boolean) => void>(),
      onFirstRow = vi.fn<() => void>(),
      onLastRow = vi.fn<() => void>(),
      onPage = vi.fn<(direction: number) => void>(),
      { reads, scroller } = prepareScrollbarDom(metrics),
      scrollReference: { current: LockedHTMLDivElement | null } = {
        current: scroller,
      },
      rendered = render(() => {
        const element = (
          <ScrollbarProbe
            loading={loading}
            onFirstRow={onFirstRow}
            onLastRow={onLastRow}
            onPage={onPage}
            onVisibleChange={onVisibleChange}
            rowCount={rowCount}
            scrollReference={scrollReference}
          />
        );
        return element;
      });
    flushStagedWrites();
    return {
      frames,
      metrics,
      onFirstRow,
      onLastRow,
      onPage,
      onVisibleChange,
      reads,
      rendered,
      scrollReference,
      scroller,
      setLoading,
      setRowCount,
    };
  },
  renderEmptyContent = function renderEmptyContent(
    properties: Parameters<typeof TableEmptyContent>[0],
  ): ReturnType<typeof render> {
    return render(() => <TableEmptyContent {...properties} />);
  },
  renderLoadingBody = function renderLoadingBody(): ReturnType<typeof render> {
    return render(() => <TableLoadingBody detail="Reading notes." />);
  },
  renderLoadErrorBody = function renderLoadErrorBody(
    onRetry: () => void,
  ): ReturnType<typeof render> {
    return render(() => {
      const element = (
        <TableLoadErrorBody
          error="Server down"
          errorTitle="Couldn’t load"
          onRetry={onRetry}
        />
      );
      return element;
    });
  };

describe("table shared components", () => {
  test("bulk bar renders actions, reasons, busy state and focus hand-off", () => {
    expect.hasAssertions();

    const properties = {
        barRef: { current: missingDiv() },
        canMove: true,
        canMoveSelectionDown: false,
        canMoveSelectionUp: true,
        canReorder: true,
        onClear: vi.fn<() => void>(),
        onDelete: vi.fn<() => void>(),
        onLeaveBackward: vi.fn<() => void>(),
        onLeaveForward: vi.fn<() => void>(),
        onMove: vi.fn<() => void>(),
        onMoveSelectionDown: vi.fn<() => void>(),
        onMoveSelectionUp: vi.fn<() => void>(),
        onOwnership: vi.fn<() => void>(),
        onTags: vi.fn<() => void>(),
        ownershipButtonRef: { current: missingButton() },
        ownershipOpen: true,
        ownershipSaving: false,
        saving: false,
        selectedCount: 1,
        selectionContiguous: true,
        tagsButtonRef: { current: missingButton() },
        tagsOpen: true,
        tagsSaving: false,
      },
      busy = {
        ...properties,
        canMove: false,
        canMoveSelectionDown: true,
        canReorder: true,
        ownershipOpen: false,
        saving: true,
        selectedCount: 2,
        selectionContiguous: false,
        tagsOpen: false,
        tagsSaving: true,
      },
      single = {
        ...properties,
        canMove: false,
        canMoveSelectionDown: true,
        canMoveSelectionUp: false,
        canReorder: true,
        ownershipSaving: false,
        saving: false,
        selectedCount: 1,
        selectionContiguous: true,
        tagsSaving: false,
      },
      [state, setState] = createSignal(properties),
      Probe = function Probe(): JSX.Element {
        return <TableBulkBar {...state()} />;
      };
    render(() => <Probe />);
    flushStagedWrites();

    expect(screen.getByText("1 selected")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Move 1 selected note up" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(
      screen.getByRole("button", { name: "Move 1 selected note down" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByText("The selection is already at the bottom"),
    ).toBeInTheDocument();
    expect(properties.barRef.current).not.toBeNull();
    expect(properties.tagsButtonRef.current).not.toBeNull();
    expect(properties.ownershipButtonRef.current).not.toBeNull();
    expect(screen.getByRole("button", { name: "Tags…" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("button", { name: "Ownership…" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Move 1 selected note up" }),
    );

    expect(properties.onMoveSelectionUp).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Move to…" }));
    fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
    fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));

    expect(properties.onMove).toHaveBeenCalled();
    expect(properties.onTags).toHaveBeenCalled();
    expect(properties.onOwnership).toHaveBeenCalled();
    expect(properties.onDelete).toHaveBeenCalled();
    expect(properties.onClear).toHaveBeenCalled();

    // Focus hand-off inside bulk bar.
    enabledButtons()[0].focus();
    fireEvent.keyDown(enabledButtons()[0], { key: "Tab", shiftKey: true });

    expect(properties.onLeaveBackward).toHaveBeenCalled();

    lastEnabledButton().focus();
    fireEvent.keyDown(lastEnabledButton(), { key: "Tab" });

    expect(properties.onLeaveForward).toHaveBeenCalled();

    enabledButtons()[0].focus();
    fireEvent.keyDown(enabledButtons()[0], { key: "Tab" });

    expect(properties.onLeaveForward).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(enabledButtons()[0], { key: "Enter" });
    // Busy saving reasons and plural labels.
    setState(busy);
    flushStagedWrites();

    expect(screen.getByText("2 selected")).toBeInTheDocument();
    expect(
      screen.getAllByText("Select a continuous range to reorder"),
    ).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Move to/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Tags…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tags…" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    // Non-contiguous takes precedence, then saving reason when contiguous.
    setState({
      ...properties,
      saving: true,
      selectedCount: 2,
      selectionContiguous: true,
    });
    flushStagedWrites();

    expect(screen.getAllByText("Saving manual order…")).toHaveLength(2);

    // Single move button active when selection can move.
    setState(single);
    flushStagedWrites();

    expect(
      screen.getByRole("button", { name: "Move 1 selected note down" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(
      screen.getByText("The selection is already at the top"),
    ).toBeInTheDocument();

    // Tab with no referenced bar or no enabled buttons is ignored.
    properties.barRef.current = missingDiv();
    fireEvent.keyDown(
      screen.getByRole("region", { name: "Selection actions" }),
      { key: "Tab" },
    );

    properties.barRef.current = document.createElement("div");
    fireEvent.keyDown(
      screen.getByRole("region", { name: "Selection actions" }),
      { key: "Tab" },
    );

    expect(properties.onLeaveForward).toHaveBeenCalledTimes(1);
  });

  test("bulk bar tracks delete working state and ignores duplicate requests", async () => {
    expect.hasAssertions();

    const pending = Promise.withResolvers<boolean>(),
      onDelete = vi.fn<(reportWorkStarted?: () => void) => Promise<void>>(
        async (reportWorkStarted) => {
          reportWorkStarted?.();
          await pending.promise;
        },
      );

    render(() => {
      const element = (
        <TableBulkBar
          canMove={false}
          canMoveSelectionDown={false}
          canMoveSelectionUp={false}
          canReorder={false}
          onClear={vi.fn<() => void>()}
          onDelete={onDelete}
          onLeaveBackward={vi.fn<() => void>()}
          onLeaveForward={vi.fn<() => void>()}
          onMove={vi.fn<() => void>()}
          onMoveSelectionDown={vi.fn<() => void>()}
          onMoveSelectionUp={vi.fn<() => void>()}
          onOwnership={vi.fn<() => void>()}
          onTags={vi.fn<() => void>()}
          ownershipOpen={false}
          ownershipSaving={false}
          saving={false}
          selectedCount={2}
          selectionContiguous
          tagsOpen={false}
          tagsSaving={false}
        />
      );
      return element;
    });
    flushStagedWrites();

    {
      const bar = screen.getByRole("region", { name: "Selection actions" }),
        deleteButton = within(bar).getByRole("button", { name: "Delete" });

      fireEvent.click(deleteButton);
      flushStagedWrites();

      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(
        within(bar).getByRole("button", { name: "Working..." }),
      ).toBeDisabled();
      expect(bar).toHaveAttribute("aria-busy", "true");
      expect(within(bar).getByRole("button", { name: "Tags…" })).toBeDisabled();

      fireEvent.click(within(bar).getByRole("button", { name: "Working..." }));
      fireEvent.keyDown(
        within(bar).getByRole("button", { name: "Working..." }),
        { key: "Enter" },
      );
      flushStagedWrites();

      expect(onDelete).toHaveBeenCalledTimes(1);

      pending.resolve(true);
      await waitFor(() => {
        expect(
          within(bar).getByRole("button", { name: "Delete" }),
        ).toBeEnabled();
      });

      expect(bar).not.toHaveAttribute("aria-busy");
    }
  });

  test("find bar reflects query states and forwards input, step, close and search-all", () => {
    expect.hasAssertions();

    const properties = {
        canSearchAll: true,
        currentIndex: 0,
        filtersActive: true,
        inputRef: { current: missingInput() },
        matchCount: 0,
        onClose: vi.fn<() => void>(),
        onQueryChange: vi.fn<(query: string) => void>(),
        onSearchAll: vi.fn<() => void>(),
        onStep: vi.fn<(direction: number) => void>(),
        pending: false,
        query: "",
      },
      [state, setState] = createSignal(properties),
      Probe = function Probe(): JSX.Element {
        return <TableFindBar {...state()} />;
      };
    render(() => <Probe />);
    flushStagedWrites();

    expect(properties.inputRef.current).toBe(findBarSearchbox());
    expect(screen.getByText("Type to find")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous match" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next match" })).toBeDisabled();

    fireEvent.input(findBarSearchbox(), { target: { value: "rare" } });

    expect(properties.onQueryChange).toHaveBeenCalledWith("rare");

    fireEvent.keyDown(findBarSearchbox(), { key: "Enter" });

    expect(properties.onStep).toHaveBeenCalledWith(1);

    fireEvent.keyDown(findBarSearchbox(), { key: "Enter", shiftKey: true });

    expect(properties.onStep).toHaveBeenCalledWith(-1);

    fireEvent.keyDown(findBarSearchbox(), { key: "a" });
    fireEvent.keyDown(findBarSearchbox(), { key: "Escape" });

    expect(properties.onClose).toHaveBeenCalled();

    setState({ ...properties, currentIndex: 1, matchCount: 3, query: "rare" });
    flushStagedWrites();

    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous match" }),
    ).not.toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous match" }));
    fireEvent.click(screen.getByRole("button", { name: "Next match" }));
    fireEvent.click(screen.getByRole("button", { name: "Close find" }));

    expect(properties.onStep).toHaveBeenCalledWith(-1);
    expect(properties.onClose).toHaveBeenCalledTimes(2);

    // Pending and search-all states.
    setState({ ...properties, pending: true, query: "  " });
    flushStagedWrites();

    expect(screen.getByText("Type to find")).toBeInTheDocument();

    setState({ ...properties, pending: true, query: "rare" });
    flushStagedWrites();

    expect(screen.getByText("Searching…")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous match" }),
    ).toBeDisabled();

    setState({
      ...properties,
      filtersActive: true,
      matchCount: 0,
      query: "rare",
    });
    flushStagedWrites();

    expect(screen.getByText("No matches in this view")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Search all notes" }));

    expect(properties.onSearchAll).toHaveBeenCalled();

    setState({
      ...properties,
      canSearchAll: false,
      filtersActive: false,
      matchCount: 0,
      query: "rare",
    });
    flushStagedWrites();

    expect(screen.getByText("No notes match")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Search all notes" }),
    ).toBeNull();
  });

  test("scrollbar subscribes to scroller metrics, supports drag, track and keyboard", async () => {
    expect.hasAssertions();

    const {
      frames,
      metrics,
      onFirstRow,
      onLastRow,
      onPage,
      onVisibleChange,
      reads,
      rendered,
      scroller,
      scrollReference,
      setLoading,
      setRowCount,
    } = renderScrollbarHarness();
    await resolveStagedWrites();

    expect(onVisibleChange).toHaveBeenLastCalledWith(true);
    expect(verticalScrollbar()).toHaveAttribute("aria-valuenow", "0");
    expect(verticalScrollbar().style.height).not.toBe("");

    // Scroll frames coalesce and read only scrollTop from cached geometry.
    reads.clientHeight = 0;
    reads.header = 0;
    reads.scrollHeight = 0;
    scroller.scrollTop = SCROLL_TOP_BASE;
    scroller.dispatchEvent(new Event("scroll"));
    scroller.dispatchEvent(new Event("scroll"));

    expect(frames).toHaveLength(1);

    frames.at(-1)?.(0);
    flushStagedWrites();

    expect(verticalScrollbar()).toHaveAttribute("aria-valuenow", "50");
    expect(reads).toStrictEqual({
      clientHeight: 0,
      header: 0,
      scrollHeight: 0,
    });

    // Duplicate update keeps same state object branch.
    scroller.dispatchEvent(new Event("scroll"));
    frames.at(-1)?.(0);
    flushStagedWrites();
    // Resize event and observer remeasure geometry.
    dispatchEvent(new Event("resize"));
    frames.at(-1)?.(0);

    expect(reads.clientHeight).toBeGreaterThan(0);

    fakeResizeObserver.instances.at(-1)?.notify();
    frames.at(-1)?.(0);
    // Header missing branch.
    // oxlint-disable-next-line typescript/no-deprecated -- jsdom querySelector override exercises header lookup.
    scroller.querySelector = missingQuery;
    dispatchEvent(new Event("resize"));
    frames.at(-1)?.(0);
    // Hide when no scroll range or track too short.
    metrics.scrollHeight = 200;
    dispatchEvent(new Event("resize"));
    frames.at(-1)?.(0);
    flushStagedWrites();

    expect(onVisibleChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("scrollbar")).toBeNull();

    // Small track branch.
    metrics.scrollHeight = 1000;
    metrics.clientHeight = 40;
    dispatchEvent(new Event("resize"));
    frames.at(-1)?.(0);
    flushStagedWrites();

    expect(screen.queryByRole("scrollbar")).toBeNull();

    // Restore visible with layout.
    metrics.clientHeight = 200;
    metrics.scrollHeight = 1000;
    dispatchEvent(new Event("resize"));
    frames.at(-1)?.(0);
    flushStagedWrites();
    // Keyboard handling.
    fireEvent.keyDown(verticalScrollbar(), { key: "ArrowDown" });

    expect(scroller.scrollTop).toBe(SCROLL_TOP_AFTER_STEP);

    fireEvent.keyDown(verticalScrollbar(), { key: "ArrowUp" });

    expect(scroller.scrollTop).toBe(SCROLL_TOP_BASE);

    fireEvent.keyDown(verticalScrollbar(), { key: "PageDown" });

    expect(onPage).toHaveBeenCalledWith(1);

    fireEvent.keyDown(verticalScrollbar(), { key: "PageUp" });

    expect(onPage).toHaveBeenCalledWith(-1);

    fireEvent.keyDown(verticalScrollbar(), { key: "Home" });

    expect(onFirstRow).toHaveBeenCalled();

    fireEvent.keyDown(verticalScrollbar(), { key: "End" });

    expect(onLastRow).toHaveBeenCalled();

    fireEvent.keyDown(verticalScrollbar(), { key: "x" });
    // Thumb drag.
    Object.defineProperty(verticalScrollbar(), "setPointerCapture", {
      configurable: true,
      value: vi.fn(),
    });
    fireEvent.pointerDown(verticalScrollbar(), { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(verticalScrollbar(), { clientY: 150 });

    expect(scroller.scrollTop).toBeGreaterThan(SCROLL_TOP_BASE);

    fireEvent.pointerUp(verticalScrollbar());
    fireEvent.pointerMove(verticalScrollbar(), { clientY: 160 });
    // Pointer cancel path.
    fireEvent.pointerDown(verticalScrollbar(), { clientY: 100, pointerId: 1 });
    fireEvent.pointerCancel(verticalScrollbar());
    // Track down with child target ignored, then direct track click.
    scrollbarTrack().getBoundingClientRect = (): DOMRect => {
      const rectangle: DOMRect = {
        bottom: 200,
        height: 160,
        left: 0,
        right: 16,
        toJSON: (): Record<string, never> => ({}),
        top: 40,
        width: 16,
        x: 0,
        y: 40,
      };
      return rectangle;
    };
    fireEvent.pointerDown(verticalScrollbar(), { clientY: 100 });
    fireEvent.pointerDown(scrollbarTrack(), { clientY: 120 });

    expect(scroller.scrollTop).toBeGreaterThanOrEqual(0);

    // Row-count changes remeasure cached geometry.
    {
      const thumbHeightBefore = verticalScrollbar().style.height;
      reads.scrollHeight = 0;
      metrics.scrollHeight = 2000;
      setRowCount(UPDATED_ROW_COUNT);
      flushStagedWrites();
      await resolveStagedWrites();

      expect(reads.scrollHeight).toBeGreaterThan(0);
      expect(verticalScrollbar().style.height).not.toBe(thumbHeightBefore);
    }

    // Null scroller guards.
    scrollReference.current = missingDiv();
    fireEvent.keyDown(verticalScrollbar(), { key: "ArrowDown" });
    fireEvent.pointerDown(verticalScrollbar(), { clientY: 100, pointerId: 1 });
    fireEvent.pointerDown(scrollbarTrack(), { clientY: 120 });
    // Track press target check while attached, then removed scroller.
    scrollReference.current = scroller;
    scrollbarTrack().append(document.createElement("span"));
    fireEvent.pointerDown(requireElement(scrollbarTrack().lastElementChild), {
      clientY: 120,
    });
    requireElement(scrollbarTrack().lastElementChild).remove();
    scrollReference.current = missingDiv();
    // Effect reruns on loading/rowCount and cleanup.
    setLoading(true);
    setRowCount(2);
    flushStagedWrites();
    await resolveStagedWrites();
    setLoading(false);
    flushStagedWrites();
    await resolveStagedWrites();
    rendered.unmount();
    scroller.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test("empty collection prompts for the first note", () => {
    expect.hasAssertions();

    const onCreateNote = vi.fn<() => void>(),
      onClearFilters = vi.fn<() => void>(),
      rendered = renderEmptyContent({
        hasActiveFilters: true,
        isCollectionEditing: false,
        isNewCollection: false,
        noCollections: false,
        notesCount: 0,
        onClearFilters,
        onCreateNote,
      });

    expect(
      screen.getByText("No notes in this collection yet."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add the first note" }));

    expect(onCreateNote).toHaveBeenCalled();

    rendered.unmount();
  });

  test("collection editing hides the first-note prompt", () => {
    expect.hasAssertions();

    const onCreateNote = vi.fn<() => void>(),
      onClearFilters = vi.fn<() => void>(),
      rendered = renderEmptyContent({
        hasActiveFilters: true,
        isCollectionEditing: true,
        isNewCollection: false,
        noCollections: false,
        notesCount: 0,
        onClearFilters,
        onCreateNote,
      });

    expect(
      screen.queryByRole("button", { name: "Add the first note" }),
    ).toBeNull();

    rendered.unmount();
  });

  test("no-collections state renders its prompt", () => {
    expect.hasAssertions();

    const onCreateNote = vi.fn<() => void>(),
      onClearFilters = vi.fn<() => void>(),
      rendered = renderEmptyContent({
        hasActiveFilters: false,
        isCollectionEditing: false,
        isNewCollection: true,
        noCollections: true,
        notesCount: 0,
        onClearFilters,
        onCreateNote,
      });

    expect(rendered.container.textContent).not.toBe("");

    rendered.unmount();
  });

  test("filtered empty state renders and clears filters", () => {
    expect.hasAssertions();

    const onCreateNote = vi.fn<() => void>(),
      onClearFilters = vi.fn<() => void>(),
      rendered = renderEmptyContent({
        hasActiveFilters: true,
        isCollectionEditing: false,
        isNewCollection: false,
        noCollections: false,
        notesCount: FILTERED_NOTE_COUNT,
        onClearFilters,
        onCreateNote,
      });

    expect(
      screen.getByText("No notes match the active filters."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(onClearFilters).toHaveBeenCalled();

    rendered.unmount();
  });

  test("unfiltered empty state omits the clear-filters action", () => {
    expect.hasAssertions();

    const onCreateNote = vi.fn<() => void>(),
      onClearFilters = vi.fn<() => void>(),
      rendered = renderEmptyContent({
        hasActiveFilters: false,
        isCollectionEditing: false,
        isNewCollection: false,
        noCollections: false,
        notesCount: FILTERED_NOTE_COUNT,
        onClearFilters,
        onCreateNote,
      });

    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();

    rendered.unmount();
  });

  test("loading body renders title and detail", () => {
    expect.hasAssertions();

    const rendered = renderLoadingBody();

    expect(screen.getByText("Loading notes…")).toBeInTheDocument();
    expect(screen.getByText("Reading notes.")).toBeInTheDocument();

    rendered.unmount();
  });

  test("error body renders message and retries", () => {
    expect.hasAssertions();

    const onRetry = vi.fn<() => void>(),
      rendered = renderLoadErrorBody(onRetry);

    expect(screen.getByText("Server down")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalled();

    rendered.unmount();
  });
});
