import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import actionsMenuSupport from "./notes-table.actions-menu.support";

const { REVEAL_SCROLL_LEFT, actionsButton, requireElement } =
    actionsMenuSupport,
  widthConstrainedRevealFixture = function widthConstrainedRevealFixture(): {
    scroller: HTMLElement;
  } {
    const button = actionsButton("BBBB"),
      scroller = requireElement(
        button.closest<HTMLElement>(".table-scroll-x"),
        "table scroller",
      ),
      scrollerBox = {
        bottom: 600,
        height: 600,
        left: 0,
        right: 400,
        top: 0,
        width: 400,
        x: 0,
        y: 0,
      };
    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 400,
      },
      scrollWidth: {
        configurable: true,
        value: 1200,
      },
    });
    scroller.getBoundingClientRect = function getBoundingClientRect(): DOMRect {
      return {
        ...scrollerBox,
        toJSON: () => ({}),
      };
    };
    button.getBoundingClientRect = (): DOMRect => {
      const returnValue: DOMRect = {
        ...scrollerBox,
        left: 370,
        right: 400,
        toJSON: () => ({}),
        width: 30,
        x: 370,
      };
      return returnValue;
    };
    button.scrollIntoView = vi.fn(() => {
      scroller.scrollLeft = REVEAL_SCROLL_LEFT;
    });
    return { scroller };
  },
  scrollingRevealScroller = function scrollingRevealScroller(): HTMLElement {
    const button = actionsButton("BBBB"),
      scroller = requireElement(
        button.closest<HTMLElement>(".table-scroll-x"),
        "table scroller",
      );
    button.scrollIntoView = vi.fn(() => {
      scroller.scrollLeft = 120;
    });
    return scroller;
  },
  expectRevealScrollKeepsMenuOpen =
    async function expectRevealScrollKeepsMenuOpen(
      scroller: LockedHTMLElement,
    ): Promise<void> {
      const menu = await screen.findByRole("menu", {
        name: "Actions for BBBB",
      });
      act(() => {
        scroller.dispatchEvent(new Event("scroll"));
      });

      expect(screen.getByRole("menu", { name: "Actions for BBBB" })).toBe(menu);
      expect(
        within(menu).getByRole("menuitem", { name: "Open" }),
      ).toHaveFocus();

      act(() => {
        scroller.dispatchEvent(new Event("scroll"));
      });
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
