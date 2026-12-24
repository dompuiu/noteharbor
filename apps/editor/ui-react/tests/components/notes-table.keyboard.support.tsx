import { act, screen, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

const requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  closestRow = function closestRow(
    element: LockedElement,
  ): HTMLTableRowElement {
    const row = element.closest("tr");
    if (!(row instanceof HTMLTableRowElement)) {
      throw new TypeError("missing table row");
    }

    return row;
  },
  noteIn = function noteIn(
    notes: readonly DomainTypes.Note[],
    id: number,
  ): DomainTypes.Note {
    const found = notes.find((item) => item.id === id);
    if (!found) {
      throw new Error(`missing note ${id}`);
    }

    return found;
  },
  focusElementInAct = function focusElementInAct(
    element: LockedHTMLElement,
  ): void {
    act(() => {
      element.focus();
    });
  },
  checkboxFor = function checkboxFor(denomination: string): HTMLInputElement {
    return screen.getByRole("checkbox", { name: `Select ${denomination}` });
  },
  rowCheckbox = function rowCheckbox(): HTMLInputElement {
    return screen.getByRole("checkbox", { name: /select ZZTEST/i });
  },
  actionsButtonFor = function actionsButtonFor(
    denomination: string,
  ): HTMLElement {
    return screen.getByRole("button", {
      name: `Actions for ${denomination}`,
    });
  },
  selectionBarRegion = function selectionBarRegion(): HTMLElement | null {
    return screen.queryByRole("region", { name: "Selection actions" });
  },
  findSelectionBar = async function findSelectionBar(): Promise<HTMLElement> {
    return screen.findByRole("region", { name: "Selection actions" });
  },
  barControl = function barControl(
    bar: LockedHTMLElement,
    name: string,
  ): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(bar)).getByRole("button", {
      name,
    });
  },
  clickRowCheckbox = async function clickRowCheckbox(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("checkbox", {
        name: `Select ${denomination}`,
      }),
    );
  },
  clickRowCheckboxes = async function clickRowCheckboxes(
    user: UserEvent,
    denominations: readonly string[],
  ): Promise<void> {
    for (const denomination of denominations) {
      // eslint-disable-next-line eslint/no-await-in-loop -- One user-event instance clicks rows in order.
      await user.click(
        // eslint-disable-next-line eslint/no-await-in-loop -- Rows are found in order before each click.
        await screen.findByRole("checkbox", {
          name: `Select ${denomination}`,
        }),
      );
    }
  },
  pressKeys = async function pressKeys(
    user: UserEvent,
    keys: readonly string[],
  ): Promise<void> {
    for (const key of keys) {
      // eslint-disable-next-line eslint/no-await-in-loop -- Keys go to one user-event instance in order.
      await user.keyboard(key);
    }
  },
  expectFocusState = function expectFocusState(
    focusedRow: LockedHTMLElement,
    unfocusedRow: LockedHTMLElement,
  ): void {
    expect(unfocusedRow).not.toHaveFocus();
    expect(focusedRow).toHaveFocus();
  },
  tabToControl = async function tabToControl(
    user: UserEvent,
    control: LockedHTMLElement,
  ): Promise<void> {
    await user.tab();

    expect(control).toHaveFocus();
  },
  pressMouseOnRow = function pressMouseOnRow(
    row: LockedHTMLTableRowElement,
  ): void {
    act(() => {
      row.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      row.focus();
    });
  },
  closeSlideshow = async function closeSlideshow(
    user: UserEvent,
  ): Promise<void> {
    const closeButton = await screen.findByRole("button", {
      name: /close slideshow/i,
    });
    await user.click(closeButton);
  },
  focusRowCheckbox = async function focusRowCheckbox(): Promise<HTMLElement> {
    const checkbox = await screen.findByRole("checkbox", {
      name: /select BBBB/i,
    });
    checkbox.focus();

    expect(checkbox).toHaveFocus();

    return checkbox;
  },
  supportModule = {
    actionsButtonFor,
    barControl,
    checkboxFor,
    clickRowCheckbox,
    clickRowCheckboxes,
    closeSlideshow,
    closestRow,
    expectFocusState,
    findSelectionBar,
    focusElementInAct,
    focusRowCheckbox,
    noteIn,
    pressKeys,
    pressMouseOnRow,
    requireElement,
    rowCheckbox,
    selectionBarRegion,
    tabToControl,
  };

export default supportModule;
