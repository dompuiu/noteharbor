import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import fixturesModule from "../support/fixtures";
import useListboxNavigation from "../../src/lib/use-listbox-navigation";

const { makeKeyboardEvent } = fixturesModule,
  DEFAULT_OPTION_COUNT = 3,
  STALE_HIGHLIGHT = 3,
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
  expectEnterIgnored = function expectEnterIgnored(highlighted: number): void {
    const nav = setup({ highlighted });

    expect(nav.press("Enter").handled).toBe(false);
    expect(nav.onPick).not.toHaveBeenCalled();
  };

interface Setup {
  readonly isOpen?: boolean;
  readonly optionCount?: number;
  readonly highlighted?: number;
  readonly closedArrow?: "openAtValue" | "openAndMove" | "downOnly";
  readonly homeEnd?: boolean;
}

describe("useListboxNavigation", () => {
  test("steps down and up through the options", () => {
    expect.hasAssertions();

    const nav = setup();

    expect(nav.press("ArrowDown").handled).toBe(true);
    expect(nav.highlighted).toBe(1);
    expect(nav.press("ArrowUp").handled).toBe(true);
    expect(nav.highlighted).toBe(0);
  });

  test("wraps at both ends", () => {
    expect.hasAssertions();

    const nav = setup({ highlighted: 2 });

    nav.press("ArrowDown");

    expect(nav.highlighted).toBe(0);

    nav.press("ArrowUp");

    expect(nav.highlighted).toBe(2);
  });

  test("enters from the ends when nothing is highlighted", () => {
    expect.hasAssertions();

    const down = setup({ highlighted: -1 });
    down.press("ArrowDown");

    expect(down.highlighted).toBe(0);

    {
      const up = setup({ highlighted: -1 });
      up.press("ArrowUp");

      expect(up.highlighted).toBe(2);
    }
  });

  test("does not move an empty list but still swallows the arrow", () => {
    expect.hasAssertions();

    const nav = setup({ highlighted: -1, optionCount: 0 }),
      { handled, event } = nav.press("ArrowDown");

    expect(handled).toBe(true);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(nav.highlighted).toBe(-1);
  });

  test("opens a closed list on the arrows the caller allows", () => {
    expect.hasAssertions();

    const both = setup({ isOpen: false });

    expect(both.press("ArrowUp").handled).toBe(true);
    expect(both.onOpen).toHaveBeenCalledWith("ArrowUp");

    {
      const downOnly = setup({ closedArrow: "downOnly", isOpen: false });

      expect(downOnly.press("ArrowUp").handled).toBe(false);
      expect(downOnly.onOpen).not.toHaveBeenCalled();
      expect(downOnly.press("ArrowDown").handled).toBe(true);
      expect(downOnly.onOpen).toHaveBeenCalledWith("ArrowDown");
    }
  });

  test("can highlight the first option as it opens", () => {
    expect.hasAssertions();

    const nav = setup({
      closedArrow: "openAndMove",
      highlighted: -1,
      isOpen: false,
    });

    nav.press("ArrowDown");

    expect(nav.highlighted).toBe(0);

    {
      const up = setup({
        closedArrow: "openAndMove",
        highlighted: -1,
        isOpen: false,
      });
      up.press("ArrowUp");

      expect(up.highlighted).toBe(2);
    }
  });

  test("jumps to an edge only when Home/End are opted in", () => {
    expect.hasAssertions();

    const plain = setup({ highlighted: 1 });

    expect(plain.press("Home").handled).toBe(false);
    expect(plain.highlighted).toBe(1);

    {
      const edges = setup({ highlighted: 1, homeEnd: true });

      expect(edges.press("End").handled).toBe(true);
      expect(edges.highlighted).toBe(2);
      expect(edges.press("Home").handled).toBe(true);
      expect(edges.highlighted).toBe(0);
    }
  });

  test("picks the highlighted option on Enter and leaves the rest alone", () => {
    expect.hasAssertions();

    const nav = setup({ highlighted: 2 });

    expect(nav.press("Enter").handled).toBe(true);
    expect(nav.onPick).toHaveBeenCalledWith(2);

    expectEnterIgnored(-1);
    expectEnterIgnored(STALE_HIGHLIGHT);
  });

  test("scrolls the highlighted option into view without a browser API", () => {
    expect.hasAssertions();

    const nav = setup(),
      element = document.createElement("button"),
      scrollIntoView = vi.fn((): void => {});
    element.scrollIntoView = scrollIntoView;

    nav.result.current.scrollOptionIntoView(element);

    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });

    expect(() => {
      nav.result.current.scrollOptionIntoView();
    }).not.toThrow();
  });
});

describe("useListboxNavigation dismissal", () => {
  test("dismisses an open list on Escape and ignores it when closed", () => {
    expect.hasAssertions();

    const nav = setup();

    expect(nav.press("Escape").handled).toBe(true);
    expect(nav.onEscape).toHaveBeenCalledTimes(1);
    // A field that wants Escape not to reach the surface adds the stop in its
    // Own callback; the hook only prevents the default.
    expect(nav.press("Escape").event.stopPropagation).not.toHaveBeenCalled();

    nav.setOpen(false);

    expect(nav.press("Escape").handled).toBe(false);
  });

  test("closes on Tab only while open", () => {
    expect.hasAssertions();

    const nav = setup();

    expect(nav.press("Tab").handled).toBe(true);
    expect(nav.onTab).toHaveBeenCalledTimes(1);

    nav.setOpen(false);

    expect(nav.press("Tab").handled).toBe(false);
  });
});
