import { type Mock, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import fixturesModule from "../support/fixtures";
import useListboxNavigation from "../../src/lib/use-listbox-navigation";

const { makeKeyboardEvent } = fixturesModule,
  DEFAULT_OPTION_COUNT = 3,
  setup = function setup(initial: Setup = {}): {
    highlighted: number;
    onEscape: Mock;
    onOpen: Mock;
    onPick: Mock;
    onTab: Mock;
    press: (
      key: string,
      isShiftKey?: boolean,
    ) => {
      event: {
        key: string;
        preventDefault: Mock;
        shiftKey: boolean;
        stopPropagation: Mock;
      };
      handled: boolean;
    };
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
  } {
    let state = {
      highlighted: initial.highlighted ?? 0,
      isOpen: initial.isOpen ?? true,
      optionCount: initial.optionCount ?? DEFAULT_OPTION_COUNT,
    };
    const onOpen = vi.fn((): void => {}),
      onPick = vi.fn((): void => {}),
      onEscape = vi.fn((): void => {}),
      onTab = vi.fn((): void => {}),
      hook = renderHook(() => {
        const returnValue = useListboxNavigation({
          closedArrow: initial.closedArrow,
          highlighted: state.highlighted,
          homeEnd: initial.homeEnd,
          isOpen: state.isOpen,
          onEscape,
          onOpen,
          onPick,
          onTab,
          optionCount: state.optionCount,
          setHighlighted: (next) => {
            if (typeof next === "function") {
              state.highlighted = next(state.highlighted);
            } else {
              state.highlighted = next;
            }

            hook.rerender();
          },
        });
        return returnValue;
      }),
      press = function press(
        key: string,
        isShiftKey = false,
      ): {
        event: {
          key: string;
          preventDefault: Mock;
          shiftKey: boolean;
          stopPropagation: Mock;
        };
        handled: boolean;
      } {
        const preventDefault = vi.fn((): void => {}),
          stopPropagation = vi.fn((): void => {}),
          event = makeKeyboardEvent({
            key,
            preventDefault,
            shiftKey: isShiftKey,
            stopPropagation,
          });

        let isHandled = false;
        act(() => {
          isHandled = hook.result.current.handleKeyDown(event);
        });

        return {
          event: { key, preventDefault, shiftKey: isShiftKey, stopPropagation },
          handled: isHandled,
        };
      };

    return {
      ...hook,
      get highlighted(): number {
        return state.highlighted;
      },
      onEscape,
      onOpen,
      onPick,
      onTab,
      press,
      setOpen(isOpen: boolean): void {
        state = { ...state, isOpen };
        hook.rerender();
      },
    };
  },
  support = {
    setup,
  };

interface Setup {
  readonly isOpen?: boolean;
  readonly optionCount?: number;
  readonly highlighted?: number;
  readonly closedArrow?: "openAtValue" | "openAndMove" | "downOnly";
  readonly homeEnd?: boolean;
}

export default support;
