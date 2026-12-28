/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Listbox navigation test harness wires reactive options and DOM key events. */
import { type Mock, vi } from "vitest";
import { createSignal, flush } from "solid-js";
import { renderHook } from "@solidjs/testing-library";
import useListboxNavigation from "../../src/lib/use-listbox-navigation";

interface Setup {
  readonly closedArrow?: "openAtValue" | "openAndMove" | "downOnly";
  readonly hasOnTab?: boolean;
  readonly highlighted?: number;
  readonly homeEnd?: boolean;
  readonly isOpen?: boolean;
  readonly optionCount?: number;
}

interface PressResult {
  readonly event: KeyboardEvent;
  readonly handled: boolean;
}

interface ListboxSetupResult {
  readonly highlighted: number;
  readonly onEscape: Mock;
  readonly onOpen: Mock;
  readonly onPick: Mock;
  readonly onTab: Mock;
  readonly press: (key: string, isShiftKey?: boolean) => PressResult;
  readonly result: {
    readonly handleKeyDown: (event: KeyboardEvent) => boolean;
    readonly scrollOptionIntoView: (element?: HTMLElement | null) => void;
  };
  readonly setOpen: (isOpen: boolean) => void;
}

const DEFAULT_OPTION_COUNT = 3,
  setup = function setup(initial: Setup = {}): ListboxSetupResult {
    const onEscape = vi.fn<() => void>(),
      onOpen = vi.fn<() => void>(),
      onPick = vi.fn<(index: number) => void>(),
      onTab = vi.fn<() => void>(),
      tabHandler = function tabHandler(): (() => void) | undefined {
        if (initial.hasOnTab === false) {
          return undefined;
        }
        return (): void => {
          onTab();
        };
      },
      hook = renderHook(() => {
        const [highlighted, setHighlighted] = createSignal(
            initial.highlighted ?? 0,
          ),
          [isOpen, setIsOpen] = createSignal(initial.isOpen ?? true),
          navigation = useListboxNavigation({
            closedArrow: initial.closedArrow,
            highlighted,
            homeEnd: initial.homeEnd,
            isOpen,
            onEscape: (): void => {
              onEscape();
            },
            onOpen: (): void => {
              onOpen();
            },
            onPick: (index): void => {
              onPick(index);
            },
            onTab: tabHandler(),
            optionCount: (): number =>
              initial.optionCount ?? DEFAULT_OPTION_COUNT,
            setHighlighted: (update): void => {
              setHighlighted(update);
            },
          });
        return { highlighted, navigation, setOpen: setIsOpen };
      }),
      press = function press(key: string, isShiftKey = false): PressResult {
        const event = new KeyboardEvent("keydown", {
            cancelable: true,
            key,
            shiftKey: isShiftKey,
          }),
          stopSpy = vi.spyOn(event, "stopPropagation"),
          handled = hook.result.navigation.handleKeyDown(event);
        flush();
        event.stopPropagation = stopSpy;
        return { event, handled };
      };

    return {
      get highlighted(): number {
        return hook.result.highlighted();
      },
      onEscape,
      onOpen,
      onPick,
      onTab,
      press,
      result: {
        handleKeyDown: (event): boolean =>
          hook.result.navigation.handleKeyDown(event),
        scrollOptionIntoView: (element): void => {
          hook.result.navigation.scrollOptionIntoView(element);
        },
      },
      setOpen(isOpen: boolean): void {
        hook.result.setOpen(isOpen);
        flush();
      },
    };
  },
  support = {
    setup,
  };

export default support;
