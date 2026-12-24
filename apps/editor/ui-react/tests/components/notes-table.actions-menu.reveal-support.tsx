import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import actionsMenuSupport from "./notes-table.actions-menu.support";

const { REVEAL_SCROLL_LEFT, actionsButton, requireElement } =
    actionsMenuSupport,
  REVEAL_SCROLLER_WIDTH = 400,
  REVEAL_SCROLLER_SCROLL_WIDTH = 1200,
  SCROLLING_REVEAL_LEFT = 120,
  REVEAL_SCROLLER_BOX = {
    bottom: 600,
    height: 600,
    left: 0,
    right: REVEAL_SCROLLER_WIDTH,
    top: 0,
    width: REVEAL_SCROLLER_WIDTH,
    x: 0,
    y: 0,
  },
  REVEAL_SCROLLER_DIMENSIONS = {
    clientWidth: {
      configurable: true,
      value: REVEAL_SCROLLER_WIDTH,
    },
    scrollWidth: {
      configurable: true,
      value: REVEAL_SCROLLER_SCROLL_WIDTH,
    },
  },
  REVEAL_BUTTON_BOX = {
    ...REVEAL_SCROLLER_BOX,
    left: 370,
    right: 400,
    toJSON: (): Record<string, never> => ({}),
    width: 30,
    x: 370,
  },
  getRevealElements = function getRevealElements(): {
    readonly button: HTMLElement;
    readonly scroller: HTMLElement;
  } {
    const button = actionsButton("BBBB"),
      scroller = requireElement(
        button.closest<HTMLElement>(".table-scroll-x"),
        "table scroller",
      );
    return { button, scroller };
  },
  configureRevealScroller = function configureRevealScroller(
    scroller: LockedHTMLElement,
  ): void {
    Object.defineProperties(scroller, REVEAL_SCROLLER_DIMENSIONS);
    Reflect.set(scroller, "getBoundingClientRect", (): DOMRect => {
      const returnValue = {
        ...REVEAL_SCROLLER_BOX,
        toJSON: (): Record<string, never> => ({}),
      };
      return returnValue;
    });
  },
  configureRevealButton = function configureRevealButton(
    button: LockedHTMLElement,
    scroller: LockedHTMLElement,
  ): void {
    Reflect.set(button, "getBoundingClientRect", (): DOMRect => {
      const returnValue = {
        ...REVEAL_BUTTON_BOX,
        toJSON: (): Record<string, never> => ({}),
      };
      return returnValue;
    });
    Reflect.set(
      button,
      "scrollIntoView",
      vi.fn(() => {
        Reflect.set(scroller, "scrollLeft", REVEAL_SCROLL_LEFT);
      }),
    );
  },
  widthConstrainedRevealFixture = function widthConstrainedRevealFixture(): {
    scroller: HTMLElement;
  } {
    const { button, scroller } = getRevealElements();
    configureRevealScroller(scroller);
    configureRevealButton(button, scroller);
    return { scroller };
  },
  scrollingRevealScroller = function scrollingRevealScroller(): HTMLElement {
    const { button, scroller } = getRevealElements();
    button.scrollIntoView = vi.fn(() => {
      scroller.scrollLeft = SCROLLING_REVEAL_LEFT;
    });
    return scroller;
  },
  dispatchScrollEvent = function dispatchScrollEvent(
    scroller: LockedHTMLElement,
  ): void {
    act(() => {
      scroller.dispatchEvent(new Event("scroll"));
    });
  },
  expectRevealScrollKeepsMenuOpen =
    async function expectRevealScrollKeepsMenuOpen(
      scroller: LockedHTMLElement,
    ): Promise<void> {
      const menu = await screen.findByRole("menu", {
        name: "Actions for BBBB",
      });
      dispatchScrollEvent(scroller);

      expect(screen.getByRole("menu", { name: "Actions for BBBB" })).toBe(menu);
      expect(
        within(menu).getByRole("menuitem", { name: "Open" }),
      ).toHaveFocus();

      dispatchScrollEvent(scroller);
      await waitFor(() => {
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      });
    },
  actionsMenuRevealSupport = {
    expectRevealScrollKeepsMenuOpen,
    scrollingRevealScroller,
    widthConstrainedRevealFixture,
  };

export default actionsMenuRevealSupport;
