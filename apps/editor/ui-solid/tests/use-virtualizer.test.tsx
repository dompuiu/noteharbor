/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Virtualizer wrapper tests replace TanStack core with a capturing fake instance. */
import { describe, expect, test, vi } from "vitest";
import FakeResizeObserver from "./support/fake-resize-observer";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useVirtualizer from "../src/lib/use-virtualizer";
import virtualCoreSupport from "./support/virtual-core-mock";

vi.mock("@tanstack/virtual-core", async () => {
  const { default: mock } = await import("./support/virtual-core-mock");
  return {
    Virtualizer: mock.FakeVirtualizer,
    elementScroll: mock.elementScroll,
    observeElementOffset: mock.observeElementOffset,
    observeElementRect: mock.observeElementRect,
  };
});

const DEFAULT_COUNT = 2,
  UPDATED_COUNT = 5,
  ROW_HEIGHT = 40,
  SMALL_ROW_HEIGHT = 10,
  TOTAL_SIZE = 123,
  VIRTUAL_ITEM_INDEX = 7,
  SCROLL_OFFSET = 10,
  SCROLL_TO_OFFSET = 55,
  FINAL_RENDER_VERSION = 3,
  { flushStagedWrites } = solidHarness,
  { captured } = virtualCoreSupport,
  resetVirtualizer = function resetVirtualizer(): void {
    captured.instances.length = 0;
    captured.didMountCleanup.mockClear();
    vi.clearAllMocks();
  },
  requireHandle = function requireHandle(
    state: Readonly<{ handle?: ReturnType<typeof useVirtualizer> }>,
  ): ReturnType<typeof useVirtualizer> {
    if (!state.handle) {
      throw new Error("Virtualizer handle was not mounted");
    }
    return state.handle;
  },
  missingRow = function missingRow(): HTMLTableRowElement | null {
    return document.querySelector<HTMLTableRowElement>(".missing-row");
  },
  missingScrollElement = function missingScrollElement(): Element | null {
    return document.querySelector(".missing-scroll-element");
  },
  requireFirstInstance =
    function requireFirstInstance(): (typeof captured.instances)[number] {
      if (captured.instances.length === 0) {
        throw new Error("Virtualizer instance was not created");
      }
      const [instance] = captured.instances;
      return instance;
    },
  MissingMeasurementsProbe = function MissingMeasurementsProbe(): JSX.Element {
    const handle = useVirtualizer(() => {
      const options = {
        count: 1,
        estimateSize: (): number => SMALL_ROW_HEIGHT,
        getScrollElement: (): Element | null => missingScrollElement(),
      };
      return options;
    });
    return (
      <output>
        {String(handle.options.initialMeasurementsCache?.length ?? "undefined")}
      </output>
    );
  };

describe("solid virtualizer wrapper", () => {
  test("mounts, refreshes options reactively and forwards handle calls", () => {
    expect.hasAssertions();

    resetVirtualizer();
    const [count, setCount] = createSignal(DEFAULT_COUNT),
      onChange = vi.fn<(...arguments_: unknown[]) => void>(),
      state: { handle?: ReturnType<typeof useVirtualizer> } = {},
      Probe = function Probe(): JSX.Element {
        state.handle = useVirtualizer(() => {
          const options = {
            count: count(),
            estimateSize: (): number => ROW_HEIGHT,
            getScrollElement: (): Element | null => missingScrollElement(),
            initialMeasurementsCache: [
              {
                end: ROW_HEIGHT,
                index: 0,
                key: 0,
                lane: 0,
                size: ROW_HEIGHT,
                start: 0,
              },
            ],
            onChange,
          };
          return options;
        });
        return <div>v</div>;
      },
      handle = function handle(): ReturnType<typeof useVirtualizer> {
        return requireHandle(state);
      },
      rendered = render(() => <Probe />);
    flushStagedWrites();

    expect(requireFirstInstance().options.observeElementOffset).toBeDefined();
    expect(requireFirstInstance().options.observeElementRect).toBeDefined();
    expect(requireFirstInstance().options.scrollToFn).toBeDefined();
    expect(
      requireFirstInstance().options.initialMeasurementsCache?.[0],
    ).toMatchObject({
      index: 0,
      size: ROW_HEIGHT,
    });

    // OnChange notifies and forwards to caller.
    requireFirstInstance().options.onChange?.({ scrollOffset: 0 }, true);
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith({ scrollOffset: 0 }, true);
    expect(handle().renderVersion()).toBe(1);
    expect(handle().getTotalSize()).toBe(TOTAL_SIZE);
    expect(handle().getVirtualItems()).toStrictEqual([
      { index: VIRTUAL_ITEM_INDEX },
    ]);

    handle().measureElement(missingRow());

    expect(requireFirstInstance().measureElement).toHaveBeenCalledWith(
      missingRow(),
    );

    handle().scrollToIndex(2, { align: "center" });

    expect(requireFirstInstance().scrollToIndex).toHaveBeenCalledWith(2, {
      align: "center",
    });

    handle().scrollToOffset(SCROLL_TO_OFFSET);

    expect(requireFirstInstance().scrollToOffset).toHaveBeenCalledWith(
      SCROLL_TO_OFFSET,
    );

    // The exposed options getter copies initial measurements and is reactive.
    expect(handle().options.initialMeasurementsCache?.[0]).toMatchObject({
      index: 0,
      size: ROW_HEIGHT,
    });
    expect(handle().options.count).toBe(DEFAULT_COUNT);

    setCount(UPDATED_COUNT);
    flushStagedWrites();

    expect(requireFirstInstance().setOptions).toHaveBeenCalled();
    expect(requireFirstInstance()._willUpdate).toHaveBeenCalled();
    expect(handle().options.count).toBe(UPDATED_COUNT);

    // New onChange callback updates render version.
    requireFirstInstance().options.onChange?.(
      { scrollOffset: SCROLL_OFFSET },
      false,
    );
    flushStagedWrites();

    expect(handle().renderVersion()).toBe(FINAL_RENDER_VERSION);

    rendered.unmount();

    expect(captured.didMountCleanup).toHaveBeenCalledTimes(1);
  });

  test("bumps the render version when the row count changes", () => {
    expect.hasAssertions();

    resetVirtualizer();
    const [count, setCount] = createSignal(DEFAULT_COUNT),
      state: { handle?: ReturnType<typeof useVirtualizer> } = {},
      Probe = function Probe(): JSX.Element {
        state.handle = useVirtualizer(() => {
          const options = {
            count: count(),
            estimateSize: (): number => ROW_HEIGHT,
            getScrollElement: (): Element | null => missingScrollElement(),
          };
          return options;
        });
        return <div>v</div>;
      },
      rendered = render(() => <Probe />);
    flushStagedWrites();

    setCount(UPDATED_COUNT);
    flushStagedWrites();

    expect(requireFirstInstance().options.count).toBe(UPDATED_COUNT);
    expect(requireHandle(state).renderVersion()).toBe(1);

    rendered.unmount();
  });

  test("measures without a ResizeObserver or scroll element", () => {
    expect.hasAssertions();

    resetVirtualizer();
    const rendered = render(() => <MissingMeasurementsProbe />),
      { options } = requireFirstInstance(),
      callback =
        vi.fn<
          (rect: { readonly height: number; readonly width: number }) => void
        >(),
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    flushStagedWrites();
    vi.stubGlobal("ResizeObserver", {});

    expect(
      options.observeElementRect?.({ scrollElement: svg }, callback),
    ).toBeUndefined();

    expect(callback).toHaveBeenCalledWith({ height: 0, width: 0 });

    expect(options.observeElementRect?.({}, callback)).toBeUndefined();

    rendered.unmount();
  });

  test("observes element size through ResizeObserver contentRect", () => {
    expect.hasAssertions();

    resetVirtualizer();
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const rendered = render(() => <MissingMeasurementsProbe />),
      callback =
        vi.fn<
          (rect: { readonly height: number; readonly width: number }) => void
        >(),
      element = document.createElement("div"),
      dispose = requireFirstInstance().options.observeElementRect?.(
        { scrollElement: element },
        callback,
      ),
      [observer] = FakeResizeObserver.instances;
    flushStagedWrites();

    observer.notifyEntries([
      {
        borderBoxSize: [],
        contentRect: { height: 300.4, width: 200.6 },
        target: element,
      },
    ]);

    expect(callback).toHaveBeenCalledWith({ height: 300, width: 201 });

    dispose?.();

    expect(observer.disconnected).toBe(true);

    rendered.unmount();
  });

  test("handles missing initial measurements", () => {
    expect.hasAssertions();

    resetVirtualizer();
    const rendered = render(() => <MissingMeasurementsProbe />);
    flushStagedWrites();

    expect(rendered.container.textContent).toBe("undefined");
  });

  test("reads options without strict-read warnings", () => {
    expect.hasAssertions();

    resetVirtualizer();
    const warnings: unknown[][] = [],
      warn = vi
        .spyOn(console, "warn")
        .mockImplementation((...arguments_: unknown[]) => {
          warnings.push(arguments_);
        }),
      [count, setCount] = createSignal(DEFAULT_COUNT),
      Probe = function Probe(): JSX.Element {
        useVirtualizer(() => {
          const options = {
            count: count(),
            estimateSize: (): number => ROW_HEIGHT,
            getScrollElement: (): Element | null => missingScrollElement(),
          };
          return options;
        });
        return <div>v</div>;
      },
      rendered = render(() => <Probe />);
    flushStagedWrites();
    setCount(UPDATED_COUNT);
    flushStagedWrites();

    expect(
      warnings.filter((arguments_) =>
        String(arguments_[0]).includes("STRICT_READ_UNTRACKED"),
      ),
    ).toStrictEqual([]);

    warn.mockRestore();
    rendered.unmount();
  });
});
