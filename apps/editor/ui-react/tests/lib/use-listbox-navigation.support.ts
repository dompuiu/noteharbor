import { type Mock, vi } from "vitest";
import { type RenderHookResult, act, renderHook } from "@testing-library/react";
import fixturesModule from "../support/fixtures";
import useListboxNavigation from "../../src/lib/use-listbox-navigation";

interface Setup {
  readonly isOpen?: boolean;
  readonly optionCount?: number;
  readonly highlighted?: number;
  readonly closedArrow?: "openAtValue" | "openAndMove" | "downOnly";
  readonly homeEnd?: boolean;
}

interface ListboxState {
  readonly highlighted: number;
  readonly isOpen: boolean;
  readonly optionCount: number;
}

type VoidMock = Mock<() => void>;

type KeyDownHandler = (
  event: LockedReactKeyboardEvent<LockedHTMLElement>,
) => boolean;

interface HookCallbacks {
  readonly onEscape: () => void;
  readonly onOpen: () => void;
  readonly onPick: () => void;
  readonly onTab: () => void;
  readonly rerender: () => void;
}

interface PressResult {
  event: {
    key: string;
    preventDefault: Mock;
    shiftKey: boolean;
    stopPropagation: Mock;
  };
  handled: boolean;
}

type ListboxHook = RenderHookResult<
  ReturnType<typeof useListboxNavigation>,
  unknown
>;

interface ListboxStore {
  readonly getState: () => ListboxState;
  readonly setHighlighted: (
    next: number | ((current: number) => number),
  ) => void;
  readonly setOpen: (isOpen: boolean) => void;
}

interface ListboxCallbacks extends HookCallbacks {
  readonly onEscape: VoidMock;
  readonly onOpen: VoidMock;
  readonly onPick: VoidMock;
  readonly onTab: VoidMock;
}

interface ListboxHarness {
  readonly hook: ListboxHook;
  readonly onEscape: VoidMock;
  readonly onOpen: VoidMock;
  readonly onPick: VoidMock;
  readonly onTab: VoidMock;
}

interface ListboxSetupResult {
  highlighted: number;
  onEscape: VoidMock;
  onOpen: VoidMock;
  onPick: VoidMock;
  onTab: VoidMock;
  press: (key: string, isShiftKey?: boolean) => PressResult;
  setOpen: (isOpen: boolean) => void;
  rerender: (properties?: unknown) => void;
  result: {
    current: {
      readonly handleKeyDown: (
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ) => boolean;
      readonly scrollOptionIntoView: (
        element?: LockedHTMLElement | null,
      ) => void;
    };
  };
  unmount: () => void;
}

const { makeKeyboardEvent } = fixturesModule,
  DEFAULT_OPTION_COUNT = 3,
  nextHighlightedValue = function nextHighlightedValue(
    current: number,
    next: number | ((value: number) => number),
  ): number {
    if (typeof next === "function") {
      return next(current);
    }
    return next;
  },
  createStore = function createStore(initial: Setup): ListboxStore {
    let state: ListboxState = {
      highlighted: initial.highlighted ?? 0,
      isOpen: initial.isOpen ?? true,
      optionCount: initial.optionCount ?? DEFAULT_OPTION_COUNT,
    };
    return {
      getState: (): ListboxState => state,
      setHighlighted: (next): void => {
        state = {
          ...state,
          highlighted: nextHighlightedValue(state.highlighted, next),
        };
      },
      setOpen: (isOpen): void => {
        state = { ...state, isOpen };
      },
    };
  },
  makeSetHighlighted = function makeSetHighlighted(
    store: ListboxStore,
    callbacks: HookCallbacks,
  ): (next: number | ((current: number) => number)) => void {
    return (next): void => {
      store.setHighlighted(next);
      callbacks.rerender();
    };
  },
  makeHookOptions = function makeHookOptions(
    initial: Setup,
    store: ListboxStore,
    callbacks: HookCallbacks,
  ): Parameters<typeof useListboxNavigation>[0] {
    const state = store.getState();
    return {
      closedArrow: initial.closedArrow,
      highlighted: state.highlighted,
      homeEnd: initial.homeEnd,
      isOpen: state.isOpen,
      onEscape: callbacks.onEscape,
      onOpen: callbacks.onOpen,
      onPick: callbacks.onPick,
      onTab: callbacks.onTab,
      optionCount: state.optionCount,
      setHighlighted: makeSetHighlighted(store, callbacks),
    };
  },
  createCallbacks = function createCallbacks(
    rerender: () => void,
  ): ListboxCallbacks {
    return {
      onEscape: vi.fn((): void => {}),
      onOpen: vi.fn((): void => {}),
      onPick: vi.fn((): void => {}),
      onTab: vi.fn((): void => {}),
      rerender,
    };
  },
  renderListboxHook = function renderListboxHook(
    initial: Setup,
    store: ListboxStore,
    callbacks: HookCallbacks,
  ): ListboxHook {
    return renderHook(() => {
      const returnValue = useListboxNavigation(
        makeHookOptions(initial, store, callbacks),
      );
      return returnValue;
    });
  },
  createHarness = function createHarness(
    initial: Setup,
    store: ListboxStore,
  ): ListboxHarness {
    const hookHolder: { hook?: ListboxHook } = {},
      callbacks = createCallbacks((): void => {
        hookHolder.hook?.rerender();
      }),
      hook = renderListboxHook(initial, store, callbacks);
    hookHolder.hook = hook;
    return {
      hook,
      onEscape: callbacks.onEscape,
      onOpen: callbacks.onOpen,
      onPick: callbacks.onPick,
      onTab: callbacks.onTab,
    };
  },
  isKeyDownHandled = function isKeyDownHandled(
    isKeyDown: KeyDownHandler,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    let isHandled = false;
    act(() => {
      isHandled = isKeyDown(event);
    });
    return isHandled;
  },
  pressKey = function pressKey(
    isKeyDown: KeyDownHandler,
    key: string,
    isShiftKey = false,
  ): PressResult {
    const preventDefault = vi.fn((): void => {}),
      stopPropagation = vi.fn((): void => {}),
      event = makeKeyboardEvent({
        key,
        preventDefault,
        shiftKey: isShiftKey,
        stopPropagation,
      }),
      isHandled = isKeyDownHandled(isKeyDown, event);
    return {
      event: { key, preventDefault, shiftKey: isShiftKey, stopPropagation },
      handled: isHandled,
    };
  },
  createPress = function createPress(
    readKeyDown: () => KeyDownHandler,
  ): (key: string, isShiftKey?: boolean) => PressResult {
    return (key, isShiftKey = false) =>
      pressKey(readKeyDown(), key, isShiftKey);
  },
  setup = function setup(initial: Setup = {}): ListboxSetupResult {
    const store = createStore(initial),
      harness = createHarness(initial, store);
    return {
      ...harness.hook,
      get highlighted(): number {
        return store.getState().highlighted;
      },
      onEscape: harness.onEscape,
      onOpen: harness.onOpen,
      onPick: harness.onPick,
      onTab: harness.onTab,
      press: createPress(() => harness.hook.result.current.handleKeyDown),
      setOpen(isOpen: boolean): void {
        store.setOpen(isOpen);
        harness.hook.rerender();
      },
    };
  },
  support = {
    setup,
  };

export default support;
