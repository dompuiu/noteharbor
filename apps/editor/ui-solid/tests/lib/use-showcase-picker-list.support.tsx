/* oxlint-disable eslint/max-lines, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The use-showcase-picker-list support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { type Mock, expect, vi } from "vitest";
import act from "../support/solid-act";
import { renderHook } from "../support/solid-testing-library";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useShowcasePickerList from "../../src/lib/showcase-picker-list-model";

interface PickerListController {
  readonly focusFirstRow: () => void;
  readonly handleListKeyDown: (
    event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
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

interface PickerListOverrides {
  readonly visible?: readonly DomainTypes.Note[];
  readonly addedIds?: Readonly<Set<number>>;
  readonly list?: LockedHTMLDivElement;
}

interface KeyEventOverrides {
  readonly target?: LockedHTMLElement;
  readonly metaKey?: boolean;
}

interface PickerListSetupResult {
  readonly filterBarRef: { readonly current: { readonly focus: Mock } };
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly result: { readonly current: PickerListController };
}

const DEFAULT_RECT_BOTTOM = 300,
  DEFAULT_RECT_RIGHT = 200,
  DEFAULT_SHELL_CLIENT_HEIGHT = 128,
  DEFAULT_SHELL_OFFSET_WIDTH = 220,
  SHELL_CLIENT_WIDTH = 100,
  SCROLLBAR_GUTTER_WIDTH = DEFAULT_SHELL_OFFSET_WIDTH - SHELL_CLIENT_WIDTH,
  SCROLL_OFFSET_ABOVE_VIEWPORT = -50,
  SCROLL_OFFSET_BELOW_VIEWPORT = 50,
  isLockedKeyboardEvent = function isLockedKeyboardEvent(
    value: unknown,
  ): value is LockedDOMKeyboardEvent<LockedHTMLDivElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "key" in value &&
      "target" in value &&
      "preventDefault" in value
    );
  },
  makeRawKeyEvent = function makeRawKeyEvent(
    key: string,
    target: LockedHTMLElement,
    isMetaKey: boolean,
  ): unknown {
    return {
      altKey: false,
      ctrlKey: false,
      key,
      metaKey: isMetaKey,
      preventDefault: vi.fn(),
      shiftKey: false,
      target,
    };
  },
  keyEvent = function keyEvent(
    key: string,
    {
      target = document.createElement("input"),
      metaKey = false,
    }: KeyEventOverrides = {},
  ): LockedDOMKeyboardEvent<LockedHTMLDivElement> {
    const event = makeRawKeyEvent(key, target, metaKey);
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
  },
  { makeNote } = fixturesModule,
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
  defineShellMetrics = function defineShellMetrics(shell: object): void {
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
  },
  makeShell = function makeShell({
    bounds = rect(),
  }: { readonly bounds?: LockedDOMRect } = {}): HTMLDivElement {
    const shell = document.createElement("div");
    defineShellMetrics(shell);
    shell.scrollTop = 0;
    shell.getBoundingClientRect = (): Readonly<DOMRect> => bounds;
    return shell;
  },
  makeRow = function makeRow(bounds: Readonly<DOMRect> = rect()): {
    checkbox: HTMLInputElement;
    row: HTMLDivElement;
  } {
    const row = document.createElement("div"),
      checkbox = document.createElement("input");
    row.setAttribute("class", "showcase-note-row");
    row.getBoundingClientRect = (): DOMRect => bounds;
    checkbox.type = "checkbox";
    row.append(checkbox);
    document.body.append(row);
    return { checkbox, row };
  },
  defaultVisibleNotes = function defaultVisibleNotes(): DomainTypes.Note[] {
    return [makeNote({ id: 1 }), makeNote({ id: 2 })];
  },
  makeListReference = function makeListReference(
    overrides: PickerListOverrides,
  ): LockedReferenceObject<LockedHTMLDivElement | null> {
    const listReference: LockedReferenceObject<LockedHTMLDivElement | null> = {
      current: makeShell(),
    };
    if (Object.hasOwn(overrides, "list")) {
      Reflect.set(listReference, "current", overrides.list);
    }
    return listReference;
  },
  renderPickerList = function renderPickerList(
    readOptions: () => Parameters<typeof useShowcasePickerList>[0],
  ): { readonly current: PickerListController } {
    const { result } = renderHook(() => {
      const returnValue = useShowcasePickerList(readOptions());
      return returnValue;
    });
    return result;
  },
  setup = function setup(
    overrides: PickerListOverrides = {},
  ): PickerListSetupResult {
    const visible = overrides.visible ?? defaultVisibleNotes(),
      addedIds = overrides.addedIds ?? new Set<number>(),
      filterBarReference = { current: { focus: vi.fn() } },
      listReference = makeListReference(overrides),
      result = renderPickerList(() => {
        const returnValue = {
          addedIds,
          filterBarRef: filterBarReference,
          listRef: listReference,
          resetKey: "one",
          visible,
        };
        return returnValue;
      });
    return { filterBarRef: filterBarReference, listRef: listReference, result };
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
    },
  showcasePickerListSupport = {
    SCROLLBAR_GUTTER_WIDTH,
    SCROLL_OFFSET_ABOVE_VIEWPORT,
    SCROLL_OFFSET_BELOW_VIEWPORT,
    createThumb,
    expectRegisteredThumbVisible,
    expectRowFocusAndScroll,
    hideThumbExpectingMissing,
    hideThumbKeepingPreview,
    keyEvent,
    makeRow,
    makeShell,
    rect,
    registerRowWithoutCheckbox,
    registerThumbWithoutShellExpectingMissing,
    setup,
    setupTest,
  };

export default showcasePickerListSupport;
