import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import columnPanSupport from "./notes-table.column-pan.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

const {
    DRAG_PAN_SCROLL_LEFT,
    FITTED_WINDOW_WIDTH,
    OVERFLOW_WINDOW_WIDTH,
    armHorizontalOverflow,
    footerKeysElement,
    notifyResizeObservers,
    requireElement,
    stubWindowWidth,
  } = columnPanSupport,
  verifyPanHintShowsOnOverflow = function verifyPanHintShowsOnOverflow(
    container: LockedHTMLElement,
  ): HTMLElement {
    const scroller = armHorizontalOverflow(container);

    // A narrower window makes the table re-measure, which re-checks whether the
    // Columns still overflow.
    stubWindowWidth(OVERFLOW_WINDOW_WIDTH);
    notifyResizeObservers();

    expect(footerKeysElement(container).textContent).toContain("to pan");

    return scroller;
  },
  verifyPanHintClearsWhenColumnsFit =
    function verifyPanHintClearsWhenColumnsFit(
      container: LockedHTMLElement,
    ): void {
      stubWindowWidth(FITTED_WINDOW_WIDTH);
      notifyResizeObservers();

      expect(footerKeysElement(container).textContent).not.toContain("to pan");
    },
  pointerDragInput = function pointerDragInput(
    target: LockedHTMLElement,
  ): Parameters<UserEvent["pointer"]>[0] {
    const element = domTypeGuards.requireElement(target),
      returnValue = [
        {
          coords: { clientX: 900, clientY: 300 },
          keys: "[MouseLeft>]",
          target: element,
        },
        {
          coords: { clientX: 800, clientY: 300 },
          target: element,
        },
        { keys: "[/MouseLeft]" },
      ];
    return returnValue;
  },
  pointerDragToPan = async function pointerDragToPan(
    user: UserEvent,
    target: LockedHTMLElement,
    scroller: LockedHTMLElement,
  ): Promise<void> {
    await user.pointer(pointerDragInput(target));

    await waitFor(() => {
      expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
    });
  },
  focusRowAndWaitActive = async function focusRowAndWaitActive(
    row: LockedHTMLElement,
  ): Promise<void> {
    act(() => {
      row.focus();
    });
    await waitFor(() => {
      expect(row).toHaveClass("table-row-link--active");
    });
  },
  assertFirstRowKeepsPanFocus = function assertFirstRowKeepsPanFocus(
    firstRow: LockedHTMLElement,
    secondRow: LockedHTMLElement,
  ): void {
    expect(firstRow).toHaveFocus();
    expect(firstRow).toHaveClass("table-row-link--active");
    expect(secondRow).not.toHaveFocus();
    expect(secondRow).not.toHaveClass("table-row-link--active");
  },
  assertStickyHeaderCell = function assertStickyHeaderCell(
    container: LockedHTMLElement,
  ): void {
    const header = requireElement(
      container.querySelector<HTMLTableCellElement>(
        ":scope thead th.table-sticky-cell--end.table-sticky-end-right",
      ),
      "sticky header cell",
    );

    expect(header.style.getPropertyValue("--table-sticky-right")).toBe("0px");
    // The header cell stays anonymous: the row menu explains itself.
    expect(header.textContent).toBe("");
  },
  assertStickyBodyCell = function assertStickyBodyCell(
    container: LockedHTMLElement,
  ): void {
    const body = requireElement(
      container.querySelector<HTMLTableCellElement>(
        ":scope tbody td.table-sticky-cell--end",
      ),
      "sticky actions cell",
    );

    expect(body.className).toContain("table-actions-cell");
    // It is still the row's last cell, so the row's focus ring and selection
    // Edge keep landing on it.
    expect(body.cellIndex).toBe(
      requireElement(body.closest<HTMLTableRowElement>("tr"), "actions row")
        .cells.length - 1,
    );
  },
  assertRightPinShadow = function assertRightPinShadow(
    container: LockedHTMLElement,
  ): void {
    const scroller = armHorizontalOverflow(container);

    fireEvent.scroll(scroller);

    expect(scroller.classList.contains("is-overflowing")).toBe(true);
    expect(scroller.classList.contains("is-scrolled-end")).toBe(false);

    scroller.scrollLeft = 600;
    fireEvent.scroll(scroller);

    expect(scroller.classList.contains("is-scrolled-end")).toBe(true);
  },
  assertNarrowMenuColumns = function assertNarrowMenuColumns(
    menu: LockedHTMLElement,
  ): void {
    const content = within(domTypeGuards.requireHTMLElement(menu));

    expect(content.getByRole("checkbox", { name: "Tags" })).toBeInTheDocument();
    expect(
      content.getByRole("checkbox", { name: "Serial" }),
    ).toBeInTheDocument();
  },
  verifyNarrowViewMenu = async function verifyNarrowViewMenu(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    const overflow = screen.getByRole("button", { name: "View options" });

    expect(
      container.querySelector(
        ":scope .table-rail-actions .table-overflow-toggle",
      ),
    ).not.toBeNull();

    await user.click(overflow);

    // The same column choices the wide rail shows, inside the one menu.
    assertNarrowMenuColumns(
      screen.getByRole("dialog", { name: "View options" }),
    );
  },
  columnPanAssertions = {
    assertFirstRowKeepsPanFocus,
    assertRightPinShadow,
    assertStickyBodyCell,
    assertStickyHeaderCell,
    focusRowAndWaitActive,
    pointerDragToPan,
    verifyNarrowViewMenu,
    verifyPanHintClearsWhenColumnsFit,
    verifyPanHintShowsOnOverflow,
  };

export default columnPanAssertions;
