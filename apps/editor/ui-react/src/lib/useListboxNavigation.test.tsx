import { act, renderHook } from "@testing-library/react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { describe, expect, test, vi } from "vitest";
import { useListboxNavigation } from "./useListboxNavigation";

const DEFAULT_OPTION_COUNT = 3,
  setup = function setup(initial: Setup = {}) {
    let state = {
        isOpen: initial.isOpen ?? true,
        optionCount: initial.optionCount ?? DEFAULT_OPTION_COUNT,
        highlighted: initial.highlighted ?? 0,
      },
      press = function press(key: string, shiftKey = false) {
        const event = {
          key,
          shiftKey,
          preventDefault: vi.fn(),
          stopPropagation: vi.fn(),
        };

        let handled = false;
        act(() => {
          handled = hook.result.current.handleKeyDown(
            event as unknown as ReactKeyboardEvent<HTMLElement>,
          );
        });

        return { event, handled };
      };
    const onOpen = vi.fn(),
      onPick = vi.fn(),
      onEscape = vi.fn(),
      onTab = vi.fn(),
      hook = renderHook(() =>
        useListboxNavigation({
          optionCount: state.optionCount,
          highlighted: state.highlighted,
          setHighlighted: (next) => {
            state.highlighted =
              typeof next === "function" ? next(state.highlighted) : next;
            hook.rerender();
          },
          isOpen: state.isOpen,
          closedArrow: initial.closedArrow,
          homeEnd: initial.homeEnd,
          onOpen,
          onPick,
          onEscape,
          onTab,
        }),
      );

    return {
      ...hook,
      press,
      onOpen,
      onPick,
      onEscape,
      onTab,
      get highlighted() {
        return state.highlighted;
      },
      setOpen(open: boolean) {
        state = { ...state, isOpen: open };
        hook.rerender();
      },
    };
  };

interface Setup {
  isOpen?: boolean;
  optionCount?: number;
  highlighted?: number;
  closedArrow?: "openAtValue" | "openAndMove" | "downOnly";
  homeEnd?: boolean;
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

    const nav = setup({ optionCount: 0, highlighted: -1 }),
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
      const downOnly = setup({ isOpen: false, closedArrow: "downOnly" });

      expect(downOnly.press("ArrowUp").handled).toBe(false);
      expect(downOnly.onOpen).not.toHaveBeenCalled();
      expect(downOnly.press("ArrowDown").handled).toBe(true);
      expect(downOnly.onOpen).toHaveBeenCalledWith("ArrowDown");
    }
  });

  test("can highlight the first option as it opens", () => {
    expect.hasAssertions();

    const nav = setup({
      isOpen: false,
      highlighted: -1,
      closedArrow: "openAndMove",
    });

    nav.press("ArrowDown");

    expect(nav.highlighted).toBe(0);

    {
      const up = setup({
        isOpen: false,
        highlighted: -1,
        closedArrow: "openAndMove",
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

    {
      const none = setup({ highlighted: -1 });

      expect(none.press("Enter").handled).toBe(false);
      expect(none.onPick).not.toHaveBeenCalled();
    }

    {
      const stale = setup({ highlighted: 3 });

      expect(stale.press("Enter").handled).toBe(false);
      expect(stale.onPick).not.toHaveBeenCalled();
    }
  });

  test("dismisses an open list on Escape and closes on Tab", () => {
    expect.hasAssertions();

    const nav = setup();

    expect(nav.press("Escape").handled).toBe(true);
    expect(nav.onEscape).toHaveBeenCalledTimes(1);
    // A field that wants Escape not to reach the surface adds the stop in its
    // Own callback; the hook only prevents the default.
    expect(nav.press("Escape").event.stopPropagation).not.toHaveBeenCalled();

    expect(nav.press("Tab").handled).toBe(true);
    expect(nav.onTab).toHaveBeenCalledTimes(1);

    nav.setOpen(false);

    expect(nav.press("Escape").handled).toBe(false);
    expect(nav.press("Tab").handled).toBe(false);
  });

  test("scrolls the highlighted option into view without a browser API", () => {
    expect.hasAssertions();

    const nav = setup(),
      element = document.createElement("button"),
      scrollIntoView = vi.fn();
    element.scrollIntoView = scrollIntoView;

    nav.result.current.scrollOptionIntoView(element);

    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });

    expect(() => nav.result.current.scrollOptionIntoView(null)).not.toThrow();
  });
});
