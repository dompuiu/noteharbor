import { describe, expect, test, vi } from "vitest";
import listboxNavigationSupport from "./use-listbox-navigation.support";

const { setup } = listboxNavigationSupport,
  STALE_HIGHLIGHT = 3,
  expectEnterIgnored = function expectEnterIgnored(highlighted: number): void {
    const nav = setup({ highlighted });

    expect(nav.press("Enter").handled).toBe(false);
    expect(nav.onPick).not.toHaveBeenCalled();
  },
  exerciseOpenAndMoveDown = function exerciseOpenAndMoveDown(): void {
    const nav = setup({
      closedArrow: "openAndMove",
      highlighted: -1,
      isOpen: false,
    });

    nav.press("ArrowDown");

    expect(nav.highlighted).toBe(0);
  },
  exerciseOpenAndMoveUp = function exerciseOpenAndMoveUp(): void {
    const up = setup({
      closedArrow: "openAndMove",
      highlighted: -1,
      isOpen: false,
    });
    up.press("ArrowUp");

    expect(up.highlighted).toBe(2);
  },
  registerStepsTest = function registerStepsTest(): void {
    test("steps down and up through the options", () => {
      expect.hasAssertions();

      const nav = setup();

      expect(nav.press("ArrowDown").handled).toBe(true);
      expect(nav.highlighted).toBe(1);
      expect(nav.press("ArrowUp").handled).toBe(true);
      expect(nav.highlighted).toBe(0);
    });
  },
  registerWrapTest = function registerWrapTest(): void {
    test("wraps at both ends", () => {
      expect.hasAssertions();

      const nav = setup({ highlighted: 2 });

      nav.press("ArrowDown");

      expect(nav.highlighted).toBe(0);

      nav.press("ArrowUp");

      expect(nav.highlighted).toBe(2);
    });
  },
  registerEnterFromEndsTest = function registerEnterFromEndsTest(): void {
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
  },
  registerEmptyListTest = function registerEmptyListTest(): void {
    test("does not move an empty list but still swallows the arrow", () => {
      expect.hasAssertions();

      const nav = setup({ highlighted: -1, optionCount: 0 }),
        { handled, event } = nav.press("ArrowDown");

      expect(handled).toBe(true);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(nav.highlighted).toBe(-1);
    });
  },
  registerClosedOpenTest = function registerClosedOpenTest(): void {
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
  },
  registerOpenAndMoveTest = function registerOpenAndMoveTest(): void {
    test("can highlight the first option as it opens", () => {
      expect.hasAssertions();

      exerciseOpenAndMoveDown();
      exerciseOpenAndMoveUp();
    });
  },
  registerEdgesTest = function registerEdgesTest(): void {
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
  },
  registerEnterPickTest = function registerEnterPickTest(): void {
    test("picks the highlighted option on Enter and leaves the rest alone", () => {
      expect.hasAssertions();

      const nav = setup({ highlighted: 2 });

      expect(nav.press("Enter").handled).toBe(true);
      expect(nav.onPick).toHaveBeenCalledWith(2);

      expectEnterIgnored(-1);
      expectEnterIgnored(STALE_HIGHLIGHT);
    });
  },
  registerScrollIntoViewTest = function registerScrollIntoViewTest(): void {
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
  };

describe("useListboxNavigation", () => {
  registerStepsTest();
  registerWrapTest();
  registerEnterFromEndsTest();
  registerEmptyListTest();
  registerClosedOpenTest();
  registerOpenAndMoveTest();
  registerEdgesTest();
  registerEnterPickTest();
  registerScrollIntoViewTest();
});
