import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useShowcasePickerList from "../../src/lib/use-showcase-picker-list";

interface PickerListController {
  readonly focusFirstRow: () => void;
  readonly handleListKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly scrollbarWidth: number;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreview:
    | { readonly noteId: number; readonly offsetY: number }
    | undefined;
  readonly useVirtualList: boolean;
}

interface PickerListSetupResult {
  readonly filterBarRef: { readonly current: { readonly focus: Mock } };
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly result: { readonly current: PickerListController };
}

const {
    virtual,
    DEFAULT_RECT_BOTTOM,
    DEFAULT_RECT_RIGHT,
    DEFAULT_SHELL_CLIENT_HEIGHT,
    DEFAULT_SHELL_OFFSET_WIDTH,
    SHELL_CLIENT_WIDTH,
    SCROLLBAR_GUTTER_WIDTH,
    SCROLL_OFFSET_ABOVE_VIEWPORT,
    SCROLL_OFFSET_BELOW_VIEWPORT,
  } = vi.hoisted(() => {
    const DEFAULT_RECT_BOTTOM = 300,
      DEFAULT_RECT_RIGHT = 200,
      DEFAULT_SHELL_CLIENT_HEIGHT = 128,
      DEFAULT_SHELL_OFFSET_WIDTH = 220,
      SHELL_CLIENT_WIDTH = 100,
      SCROLLBAR_GUTTER_WIDTH = DEFAULT_SHELL_OFFSET_WIDTH - SHELL_CLIENT_WIDTH,
      SCROLL_OFFSET_ABOVE_VIEWPORT = -50,
      SCROLL_OFFSET_BELOW_VIEWPORT = 50;
    return {
      DEFAULT_RECT_BOTTOM,
      DEFAULT_RECT_RIGHT,
      DEFAULT_SHELL_CLIENT_HEIGHT,
      DEFAULT_SHELL_OFFSET_WIDTH,
      SCROLLBAR_GUTTER_WIDTH,
      SCROLL_OFFSET_ABOVE_VIEWPORT,
      SCROLL_OFFSET_BELOW_VIEWPORT,
      SHELL_CLIENT_WIDTH,
      virtual: {
        scrollToIndex: vi.fn(),
        scrollToOffset: vi.fn(),
      },
    };
  }),
  isLockedKeyboardEvent = function isLockedKeyboardEvent(
    value: unknown,
  ): value is LockedReactKeyboardEvent<LockedHTMLDivElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "key" in value &&
      "target" in value &&
      "preventDefault" in value
    );
  },
  keyEvent = function keyEvent(
    key: string,
    {
      target = document.createElement("input"),
      metaKey = false,
    }: { readonly target?: LockedHTMLElement; readonly metaKey?: boolean } = {},
  ): LockedReactKeyboardEvent<LockedHTMLDivElement> {
    const event = {
      altKey: false,
      ctrlKey: false,
      key,
      metaKey,
      preventDefault: vi.fn(),
      shiftKey: false,
      target,
    };
    if (!isLockedKeyboardEvent(event)) {
      throw new TypeError("Expected a keyboard event");
    }
    return event;
  },
  expectRowFocusAndScroll = function expectRowFocusAndScroll(
    fixture: { readonly checkbox: LockedHTMLInputElement },
    list: LockedHTMLDivElement,
    offset: number,
  ): void {
    expect(fixture.checkbox).toHaveFocus();
    expect(list.scrollTop).toBe(offset);
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
    vi.clearAllMocks();
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: () => {
      getTotalSize: () => number;
      getVirtualItems: () => never[];
      scrollToIndex: Mock;
      scrollToOffset: Mock;
    };
  } => {
    const returnValue = {
      default: (): {
        getTotalSize: () => number;
        getVirtualItems: () => never[];
        scrollToIndex: Mock;
        scrollToOffset: Mock;
      } => {
        const returnValue = {
          getTotalSize: (): number => 0,
          getVirtualItems: (): never[] => [],
          scrollToIndex: virtual.scrollToIndex,
          scrollToOffset: virtual.scrollToOffset,
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

{
  const { makeNote } = fixturesModule,
    rect = function rect({
      top = 0,
      bottom = DEFAULT_RECT_BOTTOM,
    }: { readonly top?: number; readonly bottom?: number } = {}): DOMRect {
      return {
        bottom,
        height: bottom - top,
        left: 0,
        right: DEFAULT_RECT_RIGHT,
        toJSON: () => ({}),
        top,
        width: DEFAULT_RECT_RIGHT,
        x: 0,
        y: top,
      };
    },
    makeShell = function makeShell({
      bounds = rect(),
    }: { readonly bounds?: LockedDOMRect } = {}): HTMLDivElement {
      const shell = document.createElement("div");
      Object.defineProperties(shell, {
        clientHeight: {
          configurable: true,
          value: DEFAULT_SHELL_CLIENT_HEIGHT,
        },
        clientWidth: {
          configurable: true,
          value: SHELL_CLIENT_WIDTH,
        },
        offsetWidth: {
          configurable: true,
          value: DEFAULT_SHELL_OFFSET_WIDTH,
        },
      });
      shell.scrollTop = 0;
      shell.getBoundingClientRect = (): Readonly<DOMRect> => bounds;
      return shell;
    },
    makeRow = function makeRow(bounds: Readonly<DOMRect> = rect()): {
      checkbox: HTMLInputElement;
      row: HTMLDivElement;
    } {
      const row = document.createElement("div");
      row.setAttribute("class", "showcase-note-row");
      row.getBoundingClientRect = (): DOMRect => bounds;
      {
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        row.append(checkbox);
        document.body.append(row);
        return { checkbox, row };
      }
    },
    setup = function setup(
      overrides: {
        readonly visible?: readonly DomainTypes.Note[];
        readonly addedIds?: Readonly<Set<number>>;
        readonly list?: LockedHTMLDivElement;
      } = {},
    ): PickerListSetupResult {
      const visible = overrides.visible ?? [
          makeNote({ id: 1 }),
          makeNote({ id: 2 }),
        ],
        addedIds = overrides.addedIds ?? new Set<number>(),
        filterBarReference = { current: { focus: vi.fn() } },
        listReference: LockedReferenceObject<LockedHTMLDivElement | null> = {
          current: makeShell(),
        };
      if (Object.hasOwn(overrides, "list")) {
        Reflect.set(listReference, "current", overrides.list);
      }
      {
        const { result } = renderHook(() => {
          const returnValue = useShowcasePickerList({
            addedIds,
            filterBarRef: filterBarReference,
            listRef: listReference,
            resetKey: "one",
            visible,
          });
          return returnValue;
        });
        return {
          filterBarRef: filterBarReference,
          listRef: listReference,
          result,
        };
      }
    },
    focusFirstRowAndExpectVirtualScroll =
      function focusFirstRowAndExpectVirtualScroll(
        result: ReturnType<typeof setup>["result"],
      ): void {
        act(() => {
          result.current.focusFirstRow();
        });

        expect(result.current.useVirtualList).toBe(false);
        expect(virtual.scrollToIndex).toHaveBeenCalledWith(0, {
          align: "auto",
        });
      },
    registerRowWithoutCheckbox = function registerRowWithoutCheckbox(
      result: ReturnType<typeof setup>["result"],
      noteId: number,
    ): void {
      const noCheckbox = document.createElement("div");
      document.body.append(noCheckbox);
      act(() => {
        result.current.registerRowElement(noteId, noCheckbox);
      });
    },
    createThumb = function createThumb(): HTMLDivElement {
      const thumb = document.createElement("div");
      thumb.getBoundingClientRect = (): DOMRect => rect({ bottom: 40 });
      return thumb;
    },
    expectRegisteredThumbVisible = function expectRegisteredThumbVisible(
      result: ReturnType<typeof setup>["result"],
      thumb: LockedHTMLDivElement,
    ): void {
      act(() => {
        result.current.registerThumbElement(1, thumb);
      });
      act(() => {
        result.current.showThumbPreview(1);
      });

      expect(result.current.thumbPreview).toStrictEqual({
        noteId: 1,
        offsetY: 81,
      });
    },
    hideThumbKeepingPreview = function hideThumbKeepingPreview(
      result: ReturnType<typeof setup>["result"],
      noteId: number,
    ): void {
      act(() => {
        result.current.hideThumbPreview(noteId);
      });

      expect(result.current.thumbPreview).toStrictEqual({
        noteId: 1,
        offsetY: 81,
      });
    },
    hideThumbExpectingMissing = function hideThumbExpectingMissing(
      result: ReturnType<typeof setup>["result"],
      noteId: number,
    ): void {
      act(() => {
        result.current.hideThumbPreview(noteId);
      });

      expect(result.current.thumbPreview).toBeUndefined();
    },
    registerThumbWithoutShellExpectingMissing =
      function registerThumbWithoutShellExpectingMissing(
        result: ReturnType<typeof setup>["result"],
        listReference: LockedReferenceObject<LockedHTMLDivElement | null>,
        thumb: LockedHTMLDivElement,
      ): void {
        Reflect.set(listReference, "current", undefined);
        act(() => {
          result.current.registerThumbElement(1, thumb);
        });
        act(() => {
          result.current.showThumbPreview(1);
        });

        expect(result.current.thumbPreview).toBeUndefined();
      };

  describe("useShowcasePickerList measurements", () => {
    test("handles a missing scroll shell and missing row checkboxes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = setup({ list: undefined }),
          { row, checkbox } = makeRow();

        expect(result.current.scrollbarWidth).toBe(0);

        focusFirstRowAndExpectVirtualScroll(result);

        act(() => {
          result.current.registerRowElement(1, row);
        });

        expect(checkbox).toHaveFocus();

        registerRowWithoutCheckbox(result, 2);
        act(() => {
          result.current.handleListKeyDown(
            keyEvent("ArrowDown", { target: checkbox }),
          );
        });

        expect(checkbox).toHaveFocus();
      });
    });

    test("measures the scrollbar gutter on resize", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const list = makeShell();
        {
          const { result } = setup({ list });

          expect(result.current.scrollbarWidth).toBe(SCROLLBAR_GUTTER_WIDTH);

          act(() => {
            dispatchEvent(new Event("resize"));
          });

          expect(result.current.scrollbarWidth).toBe(SCROLLBAR_GUTTER_WIDTH);
        }
      });
    });

    test("focuses pending rows, scrolls above and below the viewport, and moves with keys", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const list = makeShell({ bounds: rect({ bottom: 300, top: 100 }) }),
          firstRow = makeRow(rect({ bottom: 90, top: 50 })),
          secondRow = makeRow(rect({ bottom: 400, top: 200 })),
          { result } = setup({ list });

        act(() => {
          result.current.focusFirstRow();
        });

        expect(virtual.scrollToIndex).toHaveBeenCalledWith(0, {
          align: "auto",
        });

        act(() => {
          result.current.registerRowElement(1, firstRow.row);
        });

        expectRowFocusAndScroll(firstRow, list, SCROLL_OFFSET_ABOVE_VIEWPORT);

        act(() => {
          result.current.registerRowElement(2, secondRow.row);
        });
        act(() => {
          result.current.handleListKeyDown(
            keyEvent("ArrowDown", { target: firstRow.checkbox }),
          );
        });

        expect(secondRow.checkbox).toHaveFocus();
        expect(list.scrollTop).toBe(SCROLL_OFFSET_BELOW_VIEWPORT);
      });
    });

    test("drops a thumbnail preview whose element or shell is missing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const list = makeShell(),
          { result, listRef } = setup({ list });

        act(() => {
          result.current.showThumbPreview(1);
        });

        expect(result.current.thumbPreview).toBeUndefined();

        {
          const thumb = createThumb();

          expectRegisteredThumbVisible(result, thumb);
          hideThumbKeepingPreview(result, 2);
          hideThumbExpectingMissing(result, 1);
          registerThumbWithoutShellExpectingMissing(result, listRef, thumb);
        }
      });
    });
  });

  describe("useShowcasePickerList keyboard guards", () => {
    test("ignores modified keys and non-row controls", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { row, checkbox } = makeRow();
        row.append(checkbox);
        {
          const { result } = setup();

          act(() => {
            result.current.handleListKeyDown(
              keyEvent("ArrowDown", { metaKey: true }),
            );
            result.current.handleListKeyDown(
              keyEvent("ArrowDown", { target: row }),
            );
            result.current.handleListKeyDown(
              keyEvent("Enter", { target: checkbox }),
            );
          });
        }

        expect(row).not.toHaveFocus();
      });
    });

    test("handles empty lists and all-added lists without moving focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const empty = setup({ visible: [] }),
          { checkbox } = makeRow();

        act(() => {
          empty.result.current.handleListKeyDown(
            keyEvent("ArrowDown", { target: checkbox }),
          );
          empty.result.current.handleListKeyDown(
            keyEvent("PageDown", { target: checkbox }),
          );
        });

        expect(virtual.scrollToIndex).not.toHaveBeenCalled();

        {
          const { result, filterBarRef } = setup(),
            firstRow = makeRow(rect({ bottom: 160, top: 120 }));

          act(() => {
            result.current.registerRowElement(1, firstRow.row);
            result.current.focusFirstRow();
          });

          expect(firstRow.checkbox).toHaveFocus();

          act(() => {
            result.current.handleListKeyDown(
              keyEvent("ArrowUp", { target: firstRow.checkbox }),
            );
          });

          expect(filterBarRef.current.focus).toHaveBeenCalled();
        }
      });
    });

    test("skips disabled added rows and empty edge jumps", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const added = setup({ addedIds: new Set([1, 2]) });
        {
          const { row, checkbox } = makeRow();

          act(() => {
            added.result.current.registerRowElement(1, row);
            added.result.current.handleListKeyDown(
              keyEvent("ArrowDown", { target: checkbox }),
            );
            added.result.current.handleListKeyDown(
              keyEvent("End", { target: checkbox }),
            );
          });
        }

        expect(virtual.scrollToIndex).not.toHaveBeenCalled();
      });
    });

    test("pages through rows and activates a checkbox with Enter", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const list = makeShell(),
          first = makeRow(rect({ bottom: 160, top: 120 })),
          second = makeRow(rect({ bottom: 200, top: 160 })),
          click = vi.fn((): void => {});

        second.checkbox.addEventListener("click", click);

        {
          const { result } = setup({ list });

          act(() => {
            result.current.registerRowElement(1, first.row);
            result.current.registerRowElement(2, second.row);
            result.current.focusFirstRow();
          });
          act(() => {
            result.current.handleListKeyDown(
              keyEvent("PageDown", { target: first.checkbox }),
            );
          });

          expect(second.checkbox).toHaveFocus();

          act(() => {
            result.current.handleListKeyDown(
              keyEvent("Home", { target: second.checkbox }),
            );
            result.current.handleListKeyDown(
              keyEvent("Enter", { target: second.checkbox }),
            );
          });

          expect(first.checkbox).toHaveFocus();
          expect(click).toHaveBeenCalled();
        }
      });
    });

    test("removes registered rows and thumbs", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = setup();
        {
          const { row } = makeRow();

          act(() => {
            result.current.registerRowElement(1, row);
            result.current.registerRowElement(1);
            result.current.registerThumbElement(1);
          });
        }

        expect(result.current.thumbPreview).toBeUndefined();
      });
    });
  });
}
