/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects, eslint/one-var -- Scenario test bodies keep setup and assertions together; scenario tests assert related UI outcomes together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test, vi } from "vitest";
import listboxNavigationSupport from "./support/use-listbox-navigation.support";

const { setup } = listboxNavigationSupport,
  STALE_HIGHLIGHT = 3,
  expectEnterIgnored = function expectEnterIgnored(highlighted: number): void {
    const nav = setup({ highlighted });

    expect(nav.press("Enter").handled).toBe(false);
    expect(nav.onPick).not.toHaveBeenCalled();
  };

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

    const up = setup({ highlighted: -1 });
    up.press("ArrowUp");

    expect(up.highlighted).toBe(2);
  });

  test("does not move an empty list but still swallows the arrow", () => {
    expect.hasAssertions();

    const nav = setup({ highlighted: -1, optionCount: 0 }),
      { handled, event } = nav.press("ArrowDown");

    expect(handled).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(nav.highlighted).toBe(-1);
  });

  test("opens a closed list on the arrows the caller allows", () => {
    expect.hasAssertions();

    const both = setup({ isOpen: false });

    expect(both.press("ArrowUp").handled).toBe(true);
    expect(both.onOpen).toHaveBeenCalled();

    const downOnly = setup({ closedArrow: "downOnly", isOpen: false });

    expect(downOnly.press("ArrowUp").handled).toBe(false);
    expect(downOnly.onOpen).not.toHaveBeenCalled();
    expect(downOnly.press("ArrowDown").handled).toBe(true);
    expect(downOnly.onOpen).toHaveBeenCalled();
  });

  test("can highlight the first option as it opens", () => {
    expect.hasAssertions();

    const down = setup({
      closedArrow: "openAndMove",
      highlighted: -1,
      isOpen: false,
    });
    down.press("ArrowDown");

    expect(down.highlighted).toBe(0);

    const up = setup({
      closedArrow: "openAndMove",
      highlighted: -1,
      isOpen: false,
    });
    up.press("ArrowUp");

    expect(up.highlighted).toBe(2);
  });

  test("jumps to an edge only when Home/End are opted in", () => {
    expect.hasAssertions();

    const plain = setup({ highlighted: 1 });

    expect(plain.press("Home").handled).toBe(false);
    expect(plain.highlighted).toBe(1);

    const edges = setup({ highlighted: 1, homeEnd: true });

    expect(edges.press("End").handled).toBe(true);
    expect(edges.highlighted).toBe(2);
    expect(edges.press("Home").handled).toBe(true);
    expect(edges.highlighted).toBe(0);
  });

  test("picks the highlighted option on Enter and leaves the rest alone", () => {
    expect.hasAssertions();

    const nav = setup({ highlighted: 2 });

    expect(nav.press("Enter").handled).toBe(true);
    expect(nav.onPick).toHaveBeenCalledWith(2);

    expectEnterIgnored(-1);
    expectEnterIgnored(STALE_HIGHLIGHT);
  });

  test("dismisses an open list on Escape and ignores it when closed", () => {
    expect.hasAssertions();

    const nav = setup();

    expect(nav.press("Escape").handled).toBe(true);
    expect(nav.onEscape).toHaveBeenCalledTimes(1);
    expect(nav.press("Escape").event.defaultPrevented).toBe(true);

    nav.setOpen(false);

    expect(nav.press("Escape").handled).toBe(false);
  });

  test("ignores unrelated keys while open", () => {
    expect.hasAssertions();

    const nav = setup({ highlighted: 1 });

    expect(nav.press("x").handled).toBe(false);
    expect(nav.highlighted).toBe(1);
  });

  test("closes on Tab only while open", () => {
    expect.hasAssertions();

    const nav = setup();

    expect(nav.press("Tab").handled).toBe(true);
    expect(nav.onTab).toHaveBeenCalledTimes(1);

    nav.setOpen(false);

    expect(nav.press("Tab").handled).toBe(false);

    const noTab = setup({ hasOnTab: false });

    expect(noTab.press("Tab").handled).toBe(false);
    expect(noTab.onTab).not.toHaveBeenCalled();
  });

  test("scrolls the highlighted option into view without a browser API", () => {
    expect.hasAssertions();

    const nav = setup(),
      element = document.createElement("button"),
      scrollIntoView = vi.fn<() => void>();
    element.scrollIntoView = scrollIntoView;

    nav.result.scrollOptionIntoView(element);

    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
    expect(() => {
      nav.result.scrollOptionIntoView();
    }).not.toThrow();
  });
});
