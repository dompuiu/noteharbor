/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types, unicorn/no-null -- Row and tags cell tests drive all cell kinds, drags, popovers and keyboard focus. */
import { type Setter, createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import NoteRow from "../src/components/note-row";
import TagsCell from "../src/components/tags-cell";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import imagePreloadCacheModule from "../src/lib/image-preload-cache";
import noteRowModelModule from "../src/lib/note-row-model";
import performanceRowsModule from "../src/lib/performance-rows";
import renderInRouter from "./support/render-in-router";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";
import tableColumnsModule from "../src/lib/table-columns";

type NoteRowHandlers = TableViewTypes.RowHandlers &
  TableViewTypes.DragRowHandlers;

interface RectInput {
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

interface NoteRowHarness {
  readonly handlers: NoteRowHandlers;
  readonly note: ReturnType<typeof fixturesModule.makeNote>;
  readonly rendered: ReturnType<typeof renderInRouter>;
  readonly row: HTMLElement;
  readonly setCanMove: Setter<boolean>;
  readonly setDropPlacement: Setter<"after" | "before" | undefined>;
  readonly setFindMarks: Setter<
    Readonly<Record<string, readonly string[]>> | undefined
  >;
  readonly setIsActive: Setter<boolean>;
  readonly setIsDragging: Setter<boolean>;
  readonly setIsFindCurrent: Setter<boolean>;
  readonly setIsSelected: Setter<boolean>;
  readonly setThumbnailsPaused: Setter<boolean>;
}

interface TagsCellPlanInput {
  readonly hiddenTags: readonly ReturnType<typeof fixturesModule.makeTag>[];
  readonly visibleTags: readonly ReturnType<typeof fixturesModule.makeTag>[];
}

interface RenderTagsCellOptions {
  readonly onApplyFilter: (
    tag: string,
    options: { readonly replace: boolean },
  ) => void;
  readonly tagPlan: TagsCellPlanInput | undefined;
  readonly tags: readonly ReturnType<typeof fixturesModule.makeTag>[];
}

const { buildNoteRowModel } = noteRowModelModule,
  { tableColumns } = tableColumnsModule,
  { makeImage, makeNote, makeTag } = fixturesModule,
  { PERF_ROWS_KEY } = performanceRowsModule,
  { flushStagedWrites } = solidHarness,
  OPEN_DELAY_BEFORE_MS = 299,
  OPEN_DELAY_MS = 300,
  CLOSE_DELAY_MS = 150,
  NOTE_ID = 7,
  MIN_MENU_ITEM_COUNT = 3,
  HIDDEN_TAG_COUNT = 3,
  LARGE_WINDOW_HEIGHT = 600,
  LARGE_WINDOW_WIDTH = 400,
  SMALL_WINDOW_SIZE = 500,
  TRIGGER_TOP = 460,
  undefinedValue: unknown = void 0,
  isAlwaysFalse = function isAlwaysFalse(): boolean {
    return false;
  },
  returnUndefined = function returnUndefined(): undefined {
    return;
  },
  domRectToJSON = function domRectToJSON(): Record<string, never> {
    return {};
  },
  getMoreTagsButton = function getMoreTagsButton(count: number): HTMLElement {
    return screen.getByRole("button", {
      name: `${String(count)} more tags`,
    });
  },
  getMenuItem = function getMenuItem(text: string): HTMLElement {
    const match = screen
      .getAllByRole("menuitem")
      .find((item: HTMLElement): boolean => {
        const content = item.textContent;
        if (text === "Open") {
          return content.startsWith("Open") && !content.includes("source");
        }
        return content.includes(text);
      });
    if (match === undefined) {
      throw new Error(`Missing menu item: ${text}`);
    }
    return match;
  },
  renderTagsCell = function renderTagsCell(
    options: Readonly<RenderTagsCellOptions>,
  ): ReturnType<typeof render> {
    const RenderTags = function RenderTags(): JSX.Element {
      return (
        <TagsCell
          onApplyFilter={options.onApplyFilter}
          tagPlan={options.tagPlan}
          tags={options.tags}
        />
      );
    };
    return render(RenderTags);
  },
  makeRect = function makeRect(input: Readonly<RectInput>): DOMRect {
    return {
      bottom: input.top + input.height,
      height: input.height,
      left: input.left,
      right: input.left + input.width,
      toJSON: domRectToJSON,
      top: input.top,
      width: input.width,
      x: input.left,
      y: input.top,
    };
  },
  mockRect = function mockRect(
    element: HTMLElement,
    input: Readonly<RectInput>,
  ): void {
    element.getBoundingClientRect = function getBoundingClientRect(): DOMRect {
      return makeRect(input);
    };
  },
  requireRow = function requireRow(container: HTMLElement): HTMLElement {
    flushStagedWrites();
    return requireElement(container.querySelector("tr.table-row-link"));
  },
  mockFocusVisibleMatches = function mockFocusVisibleMatches(): void {
    vi.spyOn(HTMLElement.prototype, "matches").mockImplementation(
      function doesSelectorMatch(this: HTMLElement, selector: string): boolean {
        if (selector === ":focus-visible") {
          return true;
        }
        return Element.prototype.matches.call(this, selector);
      },
    );
  },
  makeHandlers = function makeHandlers(): NoteRowHandlers {
    return {
      onActionsRef: vi.fn<(id: number, handle: unknown) => void>(),
      onApplyTagFilter:
        vi.fn<
          (tag: string, options?: { readonly replace?: boolean }) => void
        >(),
      onCopyNote: vi.fn<(note: unknown) => void>(),
      onDeleteNote: vi.fn<(id: number) => void>(),
      onDragEnd: vi.fn<() => void>(),
      onDragStart: vi.fn<(note: unknown, event: unknown) => void>(),
      onEditNote: vi.fn<(id: number) => void>(),
      onInsertNoteAfter: vi.fn<(id: number) => void>(),
      onMoveNote: vi.fn<(id: number) => void>(),
      onOpenNote: vi.fn<(id: number) => void>(),
      onReorderNote: vi.fn<(id: number, direction: number) => void>(),
      onRowBlur: vi.fn<(note: unknown, event: unknown) => void>(),
      onRowClick: vi.fn<(note: unknown, event: unknown) => void>(),
      onRowDragLeave: vi.fn<(note: unknown, event: unknown) => void>(),
      onRowDragOver: vi.fn<(note: unknown, event: unknown) => void>(),
      onRowDrop: vi.fn<(note: unknown, event: unknown) => void>(),
      onRowElement: vi.fn<(id: number, element: unknown) => void>(),
      onRowElementRelease: vi.fn<(id: number, element: unknown) => void>(),
      onRowFocus: vi.fn<(note: unknown) => void>(),
      onRowKeyDown: vi.fn<(note: unknown, event: unknown) => void>(),
      onRowMouseDown: vi.fn<() => void>(),
      onRowMouseUp: vi.fn<() => void>(),
      onThumbElement: vi.fn<(id: number, element: unknown) => void>(),
      onThumbElementRelease: vi.fn<(id: number, element: unknown) => void>(),
      onThumbEnter: vi.fn<(id: number) => void>(),
      onThumbLeave: vi.fn<(id: number) => void>(),
      onToggleSelection: vi.fn<(id: number) => void>(),
    };
  },
  createNoteRowHarness = function createNoteRowHarness(
    options: Readonly<{ readonly paused?: boolean }> = {},
  ): NoteRowHarness {
    const note = makeNote({
        catalog_number: "Fr. 1",
        collection_id: 1,
        collection_name: "Default",
        denomination: "One Leu",
        display_order: 2,
        grade: "65 EPQ",
        grading_company: "PMG",
        id: NOTE_ID,
        images: [
          makeImage({
            localPath: "/thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
        ],
        issue_date: "2024-01-02",
        serial: "SER-7",
        tags: [
          makeTag({ id: 1, name: "silver" }),
          makeTag({ id: 2, name: "rare" }),
        ],
        url: "https://example.com/note",
      }),
      model = buildNoteRowModel({
        columnWidths: { tags: 1000 },
        columns: tableColumns,
        firstPinnedEndColumnKey: "actions",
        lastStickyColumnKey: "catalog_number",
        marks: { serial: ["SER"] },
        note,
        stickyLeftByColumn: { catalog_number: 10 },
        stickyRightByColumn: { actions: 4 },
      }),
      handlers = makeHandlers(),
      [canMove, setCanMove] = createSignal(true),
      [dropPlacement, setDropPlacement] = createSignal<
        "after" | "before" | undefined
      >(),
      [isActive, setIsActive] = createSignal(false),
      [isDragging, setIsDragging] = createSignal(false),
      [isFindCurrent, setIsFindCurrent] = createSignal(false),
      [isSelected, setIsSelected] = createSignal(false),
      [thumbnailsPaused, setThumbnailsPaused] = createSignal(
        options.paused ?? false,
      ),
      [findMarks, setFindMarks] = createSignal<
        Readonly<Record<string, readonly string[]>> | undefined
      >({ serial: ["SER"] }),
      Probe = function Probe(): JSX.Element {
        return (
          <table>
            <tbody>
              <NoteRow
                canMove={canMove()}
                canMoveDown
                canMoveUp
                canReorder
                columns={tableColumns}
                dropPlacement={dropPlacement}
                findMarks={findMarks}
                handlers={handlers}
                index={1}
                isActive={isActive}
                isDragging={isDragging}
                isFindCurrent={isFindCurrent}
                isSelected={isSelected}
                model={() => model}
                note={note}
                reorderRail
                showGutter
                thumbnailsPaused={thumbnailsPaused()}
                totalColumnCount={tableColumns.length}
              />
            </tbody>
          </table>
        );
      },
      rendered = renderInRouter(() => <Probe />),
      row = requireRow(rendered.container);
    return {
      handlers,
      note,
      rendered,
      row,
      setCanMove,
      setDropPlacement,
      setFindMarks,
      setIsActive,
      setIsDragging,
      setIsFindCurrent,
      setIsSelected,
      setThumbnailsPaused,
    };
  };

describe("tags cell", () => {
  test("renders visible tags and applies filters with shift", () => {
    expect.hasAssertions();

    const onApplyFilter =
        vi.fn<(tag: string, options: { readonly replace: boolean }) => void>(),
      attributes = [
        makeTag({ id: 1, name: "one" }),
        makeTag({ id: 2, name: "two" }),
      ],
      hidden = [makeTag({ id: 3, name: "three" })],
      rendered = renderTagsCell({
        onApplyFilter,
        tagPlan: { hiddenTags: hidden, visibleTags: attributes },
        tags: attributes,
      });
    flushStagedWrites();
    {
      const visibleButton = screen.getByRole("button", { name: "one" });

      fireEvent.click(visibleButton);

      expect(onApplyFilter).toHaveBeenCalledWith("one", { replace: false });

      fireEvent.click(visibleButton, { shiftKey: true });

      expect(onApplyFilter).toHaveBeenLastCalledWith("one", { replace: true });
    }
    rendered.unmount();
  });

  test("delays hover open and repositions via observers, resize and scroll", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    vi.stubGlobal("innerHeight", LARGE_WINDOW_HEIGHT);
    vi.stubGlobal("innerWidth", LARGE_WINDOW_WIDTH);
    const onApplyFilter =
        vi.fn<(tag: string, options: { readonly replace: boolean }) => void>(),
      attributes = [
        makeTag({ id: 1, name: "one" }),
        makeTag({ id: 2, name: "two" }),
      ],
      hidden = [
        makeTag({ id: 3, name: "three" }),
        makeTag({ id: 4, name: "four" }),
        makeTag({ id: 5, name: "five" }),
      ],
      rendered = renderTagsCell({
        onApplyFilter,
        tagPlan: { hiddenTags: hidden, visibleTags: attributes },
        tags: attributes,
      });
    flushStagedWrites();
    {
      const more = getMoreTagsButton(HIDDEN_TAG_COUNT),
        mouseDown = new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
        });
      more.dispatchEvent(mouseDown);

      expect(mouseDown.defaultPrevented).toBe(true);

      fireEvent.mouseEnter(more);
      vi.advanceTimersByTime(OPEN_DELAY_BEFORE_MS);

      expect(screen.queryByRole("button", { name: "three" })).toBeNull();

      fireEvent.mouseLeave(more);
      fireEvent.mouseEnter(more);
      vi.advanceTimersByTime(OPEN_DELAY_MS);
      flushStagedWrites();

      expect(screen.getByRole("button", { name: "three" })).toBeInTheDocument();

      {
        const popover = requireElement(document.querySelector(".tag-popover"));
        mockRect(more, { height: 20, left: 10, top: 70, width: 50 });
        mockRect(popover, { height: 90, left: 0, top: 110, width: 280 });
        fakeResizeObserver.instances.at(-1)?.notify();
        flushStagedWrites();

        expect(popover.style.left).toBe("10px");

        dispatchEvent(new Event("resize"));
        dispatchEvent(new Event("scroll"));
        fireEvent.mouseEnter(popover);
        fireEvent.mouseLeave(more);
        fireEvent.mouseLeave(popover);
        vi.advanceTimersByTime(CLOSE_DELAY_MS);
        flushStagedWrites();

        expect(screen.queryByRole("button", { name: "three" })).toBeNull();

        fakeResizeObserver.instances.at(-1)?.notify();
        flushStagedWrites();

        expect(screen.queryByRole("button", { name: "three" })).toBeNull();
      }
    }
    rendered.unmount();
    vi.useRealTimers();
  });

  test("schedules close timers and applies hidden tag filters", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const onApplyFilter =
        vi.fn<(tag: string, options: { readonly replace: boolean }) => void>(),
      attributes = [
        makeTag({ id: 1, name: "one" }),
        makeTag({ id: 2, name: "two" }),
      ],
      hidden = [
        makeTag({ id: 3, name: "three" }),
        makeTag({ id: 4, name: "four" }),
        makeTag({ id: 5, name: "five" }),
      ],
      rendered = renderTagsCell({
        onApplyFilter,
        tagPlan: { hiddenTags: hidden, visibleTags: attributes },
        tags: attributes,
      });
    flushStagedWrites();
    {
      const more = getMoreTagsButton(HIDDEN_TAG_COUNT);
      fireEvent.focus(more);
      flushStagedWrites();

      expect(screen.getByRole("button", { name: "three" })).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "three" }), {
        shiftKey: true,
      });
      flushStagedWrites();

      expect(onApplyFilter).toHaveBeenLastCalledWith("three", {
        replace: true,
      });

      expect(screen.queryByRole("button", { name: "three" })).toBeNull();

      fireEvent.focus(more);
      vi.advanceTimersByTime(CLOSE_DELAY_MS);
      fireEvent.blur(more);
      fireEvent.focus(more);
      vi.advanceTimersByTime(CLOSE_DELAY_MS);
      flushStagedWrites();

      expect(screen.getByRole("button", { name: "three" })).toBeInTheDocument();

      fireEvent.blur(more);
      vi.advanceTimersByTime(CLOSE_DELAY_MS);
      flushStagedWrites();

      expect(screen.queryByRole("button", { name: "three" })).toBeNull();
    }
    rendered.unmount();
    vi.useRealTimers();
  });

  test("handles trigger and popover keyboard focus handoff", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const onApplyFilter =
        vi.fn<(tag: string, options: { readonly replace: boolean }) => void>(),
      attributes = [
        makeTag({ id: 1, name: "one" }),
        makeTag({ id: 2, name: "two" }),
      ],
      hidden = [
        makeTag({ id: 3, name: "three" }),
        makeTag({ id: 4, name: "four" }),
        makeTag({ id: 5, name: "five" }),
      ],
      rendered = renderTagsCell({
        onApplyFilter,
        tagPlan: { hiddenTags: hidden, visibleTags: attributes },
        tags: attributes,
      });
    flushStagedWrites();
    {
      const more = getMoreTagsButton(HIDDEN_TAG_COUNT);
      fireEvent.keyDown(more, { key: "Tab" });

      expect(screen.queryByRole("button", { name: "three" })).toBeNull();

      fireEvent.click(more);
      flushStagedWrites();
      fireEvent.keyDown(more, { key: "Tab", shiftKey: true });
      fireEvent.keyDown(more, { key: "Tab", shiftKey: false });

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "three" }),
      );

      screen.getByRole("button", { name: "five" }).focus();
      fireEvent.keyDown(
        requireElement(document.querySelector(".tag-popover")),
        {
          key: "a",
        },
      );
      fireEvent.keyDown(
        requireElement(document.querySelector(".tag-popover")),
        {
          key: "Tab",
        },
      );
      flushStagedWrites();

      expect(document.activeElement).toBe(more);
      expect(screen.getByRole("button", { name: "five" })).toBeInTheDocument();

      fireEvent.click(more);
      flushStagedWrites();

      expect(screen.queryByRole("button", { name: "five" })).toBeNull();
    }
    {
      const more = getMoreTagsButton(HIDDEN_TAG_COUNT);
      fireEvent.click(more);
      flushStagedWrites();
      screen.getByRole("button", { name: "three" }).focus();
      fireEvent.keyDown(
        requireElement(document.querySelector(".tag-popover")),
        {
          key: "Tab",
          shiftKey: true,
        },
      );
      flushStagedWrites();

      expect(document.activeElement).toBe(more);
      expect(screen.getByRole("button", { name: "five" })).toBeInTheDocument();

      fireEvent.click(more);
      flushStagedWrites();

      expect(screen.queryByRole("button", { name: "five" })).toBeNull();
    }
    {
      const more = getMoreTagsButton(HIDDEN_TAG_COUNT);
      fireEvent.click(more);
      flushStagedWrites();
      fireEvent.keyDown(
        requireElement(document.querySelector(".tag-popover")),
        {
          key: "Tab",
        },
      );
      fireEvent.keyDown(
        requireElement(document.querySelector(".tag-popover")),
        {
          key: "Escape",
        },
      );
      flushStagedWrites();

      expect(document.activeElement).toBe(more);
      expect(screen.queryByRole("button", { name: "five" })).toBeNull();
    }
    {
      const more = getMoreTagsButton(HIDDEN_TAG_COUNT);
      fireEvent.click(more);
      flushStagedWrites();
      fireEvent.focus(requireElement(document.querySelector(".tag-popover")));
      fireEvent.blur(requireElement(document.querySelector(".tag-popover")));
      vi.advanceTimersByTime(CLOSE_DELAY_MS);
      flushStagedWrites();

      expect(screen.queryByRole("button", { name: "three" })).toBeNull();
    }
    {
      const more = getMoreTagsButton(HIDDEN_TAG_COUNT);
      fireEvent.click(more);
      flushStagedWrites();
      fireEvent.click(more);
      flushStagedWrites();

      expect(screen.queryByRole("button", { name: "three" })).toBeNull();
    }
    rendered.unmount();
    vi.useRealTimers();
  });

  test("uses fallback plan and above-trigger position without ResizeObserver", () => {
    expect.hasAssertions();

    vi.stubGlobal("ResizeObserver", undefinedValue);
    vi.stubGlobal("innerHeight", SMALL_WINDOW_SIZE);
    vi.stubGlobal("innerWidth", SMALL_WINDOW_SIZE);
    const onApplyFilter =
        vi.fn<(tag: string, options: { readonly replace: boolean }) => void>(),
      first = renderTagsCell({
        onApplyFilter,
        tagPlan: undefined,
        tags: [makeTag({ id: 1, name: "plain" })],
      });

    expect(screen.getByRole("button", { name: "plain" })).toBeInTheDocument();

    first.unmount();
    {
      const second = renderTagsCell({
        onApplyFilter,
        tagPlan: {
          hiddenTags: [makeTag({ id: 2, name: "deep" })],
          visibleTags: [makeTag({ id: 1, name: "top" })],
        },
        tags: [makeTag({ id: 1, name: "top" })],
      });
      flushStagedWrites();
      mockRect(getMoreTagsButton(1), {
        height: 20,
        left: 200,
        top: TRIGGER_TOP,
        width: 40,
      });
      fireEvent.focus(getMoreTagsButton(1));
      flushStagedWrites();
      {
        const popover = requireElement(document.querySelector(".tag-popover"));

        expect(popover).not.toBeNull();
        expect(Number(popover.style.top.replace("px", ""))).toBeLessThan(
          TRIGGER_TOP,
        );
      }
      second.unmount();
    }
  });

  test("renders empty tags placeholder", () => {
    expect.hasAssertions();

    const onApplyFilter =
        vi.fn<(tag: string, options: { readonly replace: boolean }) => void>(),
      rendered = renderTagsCell({
        onApplyFilter,
        tagPlan: { hiddenTags: [], visibleTags: [] },
        tags: [],
      });
    flushStagedWrites();

    expect(rendered.container.textContent).toContain("-");

    rendered.unmount();
  });
});

describe("note row", () => {
  test("renders row cells, thumbnail lifecycle, selection and reorder drag", () => {
    expect.hasAssertions();

    const harness = createNoteRowHarness();

    expect(harness.row).toHaveClass("table-row-link--zebra");
    expect(harness.row).toHaveAttribute(
      "aria-keyshortcuts",
      "Alt+ArrowUp Alt+ArrowDown",
    );

    harness.setIsActive(true);
    harness.setIsDragging(true);
    harness.setIsFindCurrent(true);
    harness.setIsSelected(true);
    flushStagedWrites();

    expect(harness.row).toHaveClass("table-row-link--active");
    expect(harness.row).toHaveClass("table-row-link--dragging");
    expect(harness.row).toHaveClass("table-row-link--selected");
    expect(harness.row).toHaveClass("table-row-link--find-current");
    expect(harness.row).toHaveAttribute("aria-current", "true");
    expect(harness.row.querySelector(".table-gutter-cell")).not.toBeNull();
    expect(harness.row.querySelector("a")?.getAttribute("href")).toBe(
      "https://example.com/note",
    );

    fireEvent.click(requireElement(harness.row.querySelector("a")));

    expect(harness.row.querySelector("mark")?.textContent).toBe("SER");
    expect(harness.row.querySelector(".table-grade")?.textContent).toBe(
      "65 EPQ",
    );
    expect(screen.getByRole("button", { name: "silver" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "rare" })).toBeInTheDocument();

    {
      const thumbImage = requireElement(harness.row.querySelector("img")),
        wrap = requireElement(thumbImage.parentElement),
        inner = document.createElement("button");
      fireEvent.mouseEnter(wrap);

      expect(harness.handlers.onThumbEnter).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.mouseLeave(wrap);

      expect(harness.handlers.onThumbLeave).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.focus(wrap);

      expect(harness.handlers.onThumbEnter).toHaveBeenCalledTimes(2);

      fireEvent.blur(wrap);

      expect(harness.handlers.onThumbLeave).toHaveBeenCalledTimes(2);

      wrap.append(inner);
      fireEvent.blur(wrap, { relatedTarget: inner });

      expect(harness.handlers.onThumbLeave).toHaveBeenCalledTimes(2);

      fireEvent.error(thumbImage);
      flushStagedWrites();

      expect(harness.row.querySelector(".table-thumb")).toBeNull();
      expect(harness.handlers.onThumbElementRelease).toHaveBeenCalledWith(
        NOTE_ID,
        wrap,
      );
    }
    {
      const handle = requireElement(harness.row.querySelector(".drag-handle")),
        transfer = {
          effectAllowed: "",
          setData: vi.fn(),
          setDragImage: vi.fn(),
        },
        dragStart = new Event("dragstart", {
          bubbles: true,
          cancelable: true,
        });

      expect(handle).not.toBeNull();

      fireEvent.click(handle);
      fireEvent.click(requireElement(handle.parentElement));
      Object.defineProperty(dragStart, "dataTransfer", { value: transfer });
      handle.dispatchEvent(dragStart);

      expect(harness.handlers.onDragStart).toHaveBeenCalledWith(
        harness.note,
        dragStart,
      );

      fireEvent.dragEnd(handle);

      expect(harness.handlers.onDragEnd).toHaveBeenCalled();
    }
    {
      const checkbox = requireElement(
          harness.row.querySelector("input[type='checkbox']"),
        ),
        selectionCell = requireElement(checkbox.closest("td")),
        selectionChild = document.createElement("span");

      expect(selectionCell).toHaveClass("align-center", "table-sticky-cell");
      expect(selectionCell.style.getPropertyValue("--table-sticky-left")).toBe(
        "0px",
      );

      fireEvent.change(checkbox, { target: { checked: true } });

      expect(harness.handlers.onToggleSelection).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.click(selectionCell);

      expect(harness.handlers.onToggleSelection).toHaveBeenCalledTimes(2);

      selectionCell.append(selectionChild);
      selectionChild.dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(harness.handlers.onToggleSelection).toHaveBeenCalledTimes(2);

      selectionChild.remove();
    }
    harness.rendered.unmount();
  });

  test("defers new thumbnail loads while scrolling and keeps loaded ones", () => {
    expect.hasAssertions();

    const harness = createNoteRowHarness(),
      loaded = requireElement(harness.row.querySelector("img")),
      pausedHarness = createNoteRowHarness({ paused: true }),
      deferred = requireElement(pausedHarness.row.querySelector("img"));

    expect(loaded.getAttribute("src")).toBe("/thumb.jpg");
    expect(loaded.className).toBe("table-thumb");
    expect(
      harness.row.querySelector(".table-thumb-placeholder"),
    ).not.toBeNull();

    fireEvent.load(loaded);
    flushStagedWrites();

    expect(loaded.className).toBe("table-thumb table-thumb--loaded");
    expect(harness.row.querySelector(".table-thumb-placeholder")).toBeNull();
    expect(deferred.getAttribute("src")).toBeNull();
    expect(
      pausedHarness.row.querySelector(".table-thumb-placeholder"),
    ).not.toBeNull();

    harness.setThumbnailsPaused(true);
    flushStagedWrites();

    expect(loaded.getAttribute("src")).toBe("/thumb.jpg");

    pausedHarness.setThumbnailsPaused(false);
    flushStagedWrites();

    expect(deferred.getAttribute("src")).toBe("/thumb.jpg");
    expect(
      pausedHarness.row.querySelector(".table-thumb-placeholder"),
    ).not.toBeNull();

    fireEvent.load(deferred);
    flushStagedWrites();

    expect(
      pausedHarness.row.querySelector(".table-thumb-placeholder"),
    ).toBeNull();

    pausedHarness.rendered.unmount();
    harness.rendered.unmount();
  });

  test("renders a preloaded thumbnail while scrolling is paused", () => {
    expect.hasAssertions();

    const getPreloadedImage = vi
      .spyOn(imagePreloadCacheModule, "getPreloadedImage")
      .mockReturnValue(document.createElement("img"));
    try {
      const harness = createNoteRowHarness({ paused: true }),
        image = requireElement(harness.row.querySelector("img"));

      expect(image.getAttribute("src")).toBe("/thumb.jpg");
      expect(getPreloadedImage).toHaveBeenCalledWith({
        cache: "thumbnail",
        source: "/thumb.jpg",
      });

      harness.rendered.unmount();
    } finally {
      getPreloadedImage.mockRestore();
    }
  });

  test("opens actions menu and runs row actions", () => {
    expect.hasAssertions();

    const harness = createNoteRowHarness();
    {
      const actionsButton = requireElement(
        harness.row.querySelector("button[aria-haspopup='menu']"),
      );

      expect(actionsButton).not.toBeNull();

      fireEvent.click(actionsButton);
      flushStagedWrites();

      expect(screen.getAllByRole("menuitem").length).toBeGreaterThan(
        MIN_MENU_ITEM_COUNT,
      );

      fireEvent.click(getMenuItem("Open"));
      flushStagedWrites();

      expect(harness.handlers.onOpenNote).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.click(actionsButton);
      flushStagedWrites();
      fireEvent.click(getMenuItem("Edit"));
      flushStagedWrites();

      expect(harness.handlers.onEditNote).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.click(actionsButton);
      flushStagedWrites();
      fireEvent.click(getMenuItem("Copy details"));
      flushStagedWrites();

      expect(harness.handlers.onCopyNote).toHaveBeenCalledWith(harness.note);

      fireEvent.click(actionsButton);
      flushStagedWrites();
      fireEvent.click(getMenuItem("Insert note below"));
      flushStagedWrites();

      expect(harness.handlers.onInsertNoteAfter).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.click(actionsButton);
      flushStagedWrites();

      expect(getMenuItem("Open source")).toHaveAttribute(
        "href",
        "https://example.com/note",
      );

      fireEvent.click(getMenuItem("Move to…"));
      flushStagedWrites();

      expect(harness.handlers.onMoveNote).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.click(actionsButton);
      flushStagedWrites();
      fireEvent.click(getMenuItem("Move up"));
      flushStagedWrites();

      expect(harness.handlers.onReorderNote).toHaveBeenCalledWith(NOTE_ID, -1);

      fireEvent.click(actionsButton);
      flushStagedWrites();
      fireEvent.click(getMenuItem("Move down"));
      flushStagedWrites();

      expect(harness.handlers.onReorderNote).toHaveBeenCalledWith(NOTE_ID, 1);

      fireEvent.click(actionsButton);
      flushStagedWrites();
      fireEvent.click(getMenuItem("Delete"));
      flushStagedWrites();

      expect(harness.handlers.onDeleteNote).toHaveBeenCalledWith(NOTE_ID);

      fireEvent.click(actionsButton);
      flushStagedWrites();
      fireEvent.keyDown(document.body, { key: "Escape" });
    }
    harness.rendered.unmount();
  });

  test("delegates row events to handlers", () => {
    expect.hasAssertions();

    const harness = createNoteRowHarness();
    fireEvent.click(harness.row);

    expect(harness.handlers.onRowClick).toHaveBeenCalledWith(
      harness.note,
      expect.anything(),
    );

    fireEvent.dragOver(harness.row);

    expect(harness.handlers.onRowDragOver).toHaveBeenCalledWith(
      harness.note,
      expect.anything(),
    );

    fireEvent.dragLeave(harness.row);

    expect(harness.handlers.onRowDragLeave).toHaveBeenCalledWith(
      harness.note,
      expect.anything(),
    );

    fireEvent.drop(harness.row);

    expect(harness.handlers.onRowDrop).toHaveBeenCalledWith(
      harness.note,
      expect.anything(),
    );

    fireEvent.keyDown(harness.row, { key: "Enter" });

    expect(harness.handlers.onRowKeyDown).toHaveBeenCalledWith(
      harness.note,
      expect.anything(),
    );

    fireEvent.mouseDown(harness.row);
    fireEvent.mouseUp(harness.row);

    expect(harness.handlers.onRowMouseDown).toHaveBeenCalled();
    expect(harness.handlers.onRowMouseUp).toHaveBeenCalled();

    fireEvent.focus(harness.row);

    expect(harness.handlers.onRowFocus).toHaveBeenCalledWith(harness.note);

    fireEvent.blur(harness.row);

    expect(harness.handlers.onRowBlur).toHaveBeenCalledWith(
      harness.note,
      expect.anything(),
    );

    harness.rendered.unmount();
  });

  test("updates focus-within state and renders drop placeholders", () => {
    expect.hasAssertions();

    const harness = createNoteRowHarness();
    mockFocusVisibleMatches();
    fireEvent.focusIn(
      requireElement(harness.row.querySelector("input[type='checkbox']")),
    );
    flushStagedWrites();

    expect(harness.row).toHaveClass("table-row-link--focus-within");

    fireEvent.focusOut(harness.row);
    flushStagedWrites();

    expect(harness.row).not.toHaveClass("table-row-link--focus-within");

    vi.restoreAllMocks();
    harness.setDropPlacement("before");
    flushStagedWrites();

    expect(
      harness.rendered.container.querySelector(".table-drop-placeholder-row"),
    ).not.toBeNull();

    harness.setDropPlacement("after");
    flushStagedWrites();

    expect(
      harness.rendered.container.querySelector(".table-drop-placeholder-row"),
    ).not.toBeNull();

    harness.setDropPlacement(undefined);
    harness.setFindMarks(undefined);
    flushStagedWrites();

    expect(
      harness.rendered.container.querySelector(".table-drop-placeholder-row"),
    ).toBeNull();

    harness.rendered.unmount();
  });

  test("renders placeholders for empty data fields", () => {
    expect.hasAssertions();

    const blank = makeNote({
        denomination: "",
        display_order: undefined,
        grade: "",
        id: 9,
        images: [],
        tags: [],
      }),
      blankModel = buildNoteRowModel({
        columnWidths: {},
        columns: tableColumns,
        lastStickyColumnKey: undefined,
        note: blank,
        stickyLeftByColumn: {},
      }),
      handlers = makeHandlers(),
      BlankRow = function BlankRow(): JSX.Element {
        return (
          <table>
            <tbody>
              <NoteRow
                canMove={false}
                canMoveDown={false}
                canMoveUp={false}
                canReorder={false}
                columns={tableColumns}
                dropPlacement={returnUndefined}
                findMarks={returnUndefined}
                handlers={handlers}
                index={0}
                isActive={isAlwaysFalse}
                isDragging={isAlwaysFalse}
                isFindCurrent={isAlwaysFalse}
                isSelected={isAlwaysFalse}
                model={() => blankModel}
                note={blank}
                reorderRail={false}
                showGutter={false}
                totalColumnCount={tableColumns.length}
              />
            </tbody>
          </table>
        );
      },
      rendered = renderInRouter(BlankRow);
    flushStagedWrites();

    expect(rendered.container.textContent).toContain("-");

    rendered.unmount();
  });
});

describe("note row element registration", () => {
  test("unregisters the row element on unmount", () => {
    expect.hasAssertions();

    const { handlers, note, rendered } = createNoteRowHarness();
    flushStagedWrites();

    expect(handlers.onRowElement).toHaveBeenCalledWith(
      note.id,
      expect.anything(),
    );

    vi.mocked(handlers.onRowElement).mockClear();
    rendered.unmount();

    expect(handlers.onRowElement).not.toHaveBeenCalledWith(note.id, null);
    expect(handlers.onRowElementRelease).toHaveBeenCalledWith(
      note.id,
      expect.anything(),
    );
  });
});

describe("note row performance reporting", () => {
  test("skips row reporting when no performance hook is installed", () => {
    expect.hasAssertions();

    const reportSpy = vi.spyOn(performanceRowsModule, "reportPerformanceRow");
    try {
      const { rendered, setCanMove } = createNoteRowHarness();
      flushStagedWrites();

      setCanMove(false);
      flushStagedWrites();

      expect(reportSpy).not.toHaveBeenCalled();

      rendered.unmount();
    } finally {
      reportSpy.mockRestore();
    }
  });

  test("reports a row again when canMove changes", () => {
    expect.hasAssertions();

    const rows = new Set<number>();
    Reflect.set(globalThis, PERF_ROWS_KEY, rows);
    try {
      const { note, rendered, setCanMove } = createNoteRowHarness();
      flushStagedWrites();

      expect(rows.has(note.id)).toBe(true);

      rows.clear();

      setCanMove(false);
      flushStagedWrites();

      expect(rows.has(note.id)).toBe(true);

      rendered.unmount();
    } finally {
      Reflect.deleteProperty(globalThis, PERF_ROWS_KEY);
    }
  });
});
