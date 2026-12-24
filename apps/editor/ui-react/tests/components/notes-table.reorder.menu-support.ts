import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, vi } from "vitest";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../../src/lib/dom-guards";
import reorderSupportModule from "./notes-table.reorder.support";

const {
    focusRow,
    getNotes,
    reorderNotes,
    reorderedPayload,
    rowDenominations,
    throwSaveNotStarted,
  } = reorderSupportModule,
  openRowMenu = async function openRowMenu(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    return screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });
  },
  expectRowMenuEdgeState = function expectRowMenuEdgeState(
    menu: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(menu)).getByRole("menuitem", {
        name: "Move up",
      }),
    ).toBeDisabled();
    expect(
      within(domTypeGuards.requireHTMLElement(menu)).getByRole("menuitem", {
        name: "Move down",
      }),
    ).toBeEnabled();
  },
  activateMoveItem = async function activateMoveItem(
    user: UserEvent,
    menu: LockedHTMLElement,
    itemName: string,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(menu)).getByRole("menuitem", {
        name: itemName,
      }),
    );
  },
  expectFirstRowMenuEdgeState = async function expectFirstRowMenuEdgeState(
    user: UserEvent,
  ): Promise<void> {
    const menu = await openRowMenu(user, "AAAA");
    expectRowMenuEdgeState(menu);
    await user.keyboard("{Escape}");
  },
  moveRowViaMenu = async function moveRowViaMenu(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    const menu = await openRowMenu(user, "CCCC");
    // The menu is row-scoped even with a multi-selection: no count, and only
    // CCCC moves.
    await activateMoveItem(user, menu, "Move down");

    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "BBBB",
      "DDDD",
      "CCCC",
      "EEEE",
    ]);
  },
  expectBulkBarMovesDisabled = function expectBulkBarMovesDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" });

    expect(
      within(bar).getByRole("button", { name: "Move 2 selected notes up" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      within(bar).getByRole("button", { name: "Move 2 selected notes down" }),
    ).toHaveAttribute("aria-disabled", "true");
  },
  moveRowThroughMenu = async function moveRowThroughMenu(
    user: UserEvent,
    denomination: string,
    itemName: string,
  ): Promise<void> {
    const menu = await openRowMenu(user, denomination);
    await activateMoveItem(user, menu, itemName);
  },
  getBulkMoveDownButton = function getBulkMoveDownButton(): HTMLElement {
    const bar = screen.getByRole("region", { name: "Selection actions" });
    return within(bar).getByRole("button", {
      name: "Move 2 selected notes down",
    });
  },
  expectBulkMoveDownResult = function expectBulkMoveDownResult(
    container: LockedHTMLElement,
    moveDown: LockedHTMLElement,
  ): void {
    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "DDDD",
      "BBBB",
      "CCCC",
      "EEEE",
    ]);
    expect(screen.getByLabelText("Select BBBB")).toBeChecked();
    expect(screen.getByLabelText("Select CCCC")).toBeChecked();
    expect(moveDown).toHaveFocus();
  },
  selectAndBulkMoveDown = async function selectAndBulkMoveDown(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    const moveDown = getBulkMoveDownButton();

    expect(moveDown).toBeEnabled();

    await user.click(moveDown);

    expectBulkMoveDownResult(container, moveDown);
  },
  createDeferredBulkSave = async function createDeferredBulkSave(
    notes: readonly DomainTypes.Note[],
    ids: readonly number[],
    setResolver: (resolver: () => void) => void,
  ): Promise<ApiTypes.NotesPayload> {
    const byId = new Map(notes.map((item) => [item.id, item]));
    return new Promise<ApiTypes.NotesPayload>((resolve) => {
      setResolver((): void => {
        resolve(reorderedPayload(byId, ids));
      });
    });
  },
  mockDeferredBulkReorder = function mockDeferredBulkReorder(
    notes: readonly DomainTypes.Note[],
  ): { resolveNextSave: () => void } {
    let resolveSave: () => void = throwSaveNotStarted;
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      const returnValue = createDeferredBulkSave(notes, ids, (resolver) => {
        resolveSave = resolver;
      });
      return returnValue;
    });

    return {
      resolveNextSave: (): void => {
        resolveSave();
      },
    };
  },
  expectBulkMoveSaving = async function expectBulkMoveSaving(
    moveDown: LockedHTMLElement,
  ): Promise<void> {
    // The arrow keeps its node and its focus; it reports the save instead of
    // Vanishing or accepting a second press.
    await waitFor(() => {
      expect(moveDown).toHaveAttribute("aria-disabled", "true");
    });

    expect(moveDown).toHaveAttribute("title", "Saving manual order…");
    expect(moveDown).toHaveFocus();
  },
  finishBulkMoveSave = async function finishBulkMoveSave(
    container: LockedHTMLElement,
    moveDown: LockedHTMLElement,
    resolveNextSave: () => void,
  ): Promise<void> {
    act(() => {
      resolveNextSave();
    });
    await waitFor(() => {
      expect(moveDown).not.toHaveAttribute("aria-disabled");
    });

    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "DDDD",
      "BBBB",
      "CCCC",
      "EEEE",
    ]);
  },
  bulkMoveDownWhileSaving = async function bulkMoveDownWhileSaving(
    container: LockedHTMLElement,
    user: UserEvent,
    resolveNextSave: () => void,
  ): Promise<void> {
    const moveDown = getBulkMoveDownButton();
    await user.click(moveDown);
    await expectBulkMoveSaving(moveDown);
    await finishBulkMoveSave(container, moveDown, resolveNextSave);
  },
  expectGappedBulkBarDisabled = function expectGappedBulkBarDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      moveUp = within(bar).getByRole("button", {
        name: "Move 2 selected notes up",
      }),
      moveDown = within(bar).getByRole("button", {
        name: "Move 2 selected notes down",
      });

    expect(moveUp).toHaveAttribute("aria-disabled", "true");
    expect(moveDown).toHaveAttribute("aria-disabled", "true");
    expect(moveUp).toHaveAccessibleDescription(
      "Select a continuous range to reorder",
    );
    expect(moveUp).toHaveAttribute(
      "title",
      "Select a continuous range to reorder",
    );
  },
  expectBulkTopEdgeDisabled = function expectBulkTopEdgeDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      moveUp = within(bar).getByRole("button", {
        name: "Move 2 selected notes up",
      });

    expect(moveUp).toHaveAttribute("aria-disabled", "true");
    expect(moveUp).toHaveAttribute(
      "title",
      "The selection is already at the top",
    );
    expect(moveUp).toHaveAccessibleDescription(
      "The selection is already at the top",
    );
  },
  expectBulkBottomEdgeDisabled = function expectBulkBottomEdgeDisabled(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      moveDown = within(bar).getByRole("button", {
        name: "Move 2 selected notes down",
      });

    expect(moveDown).toHaveAttribute("aria-disabled", "true");
    expect(moveDown).toHaveAccessibleDescription(
      "The selection is already at the bottom",
    );
  },
  openRowMenuAndRefocusTrigger = async function openRowMenuAndRefocusTrigger(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for AAAA" }));
    await screen.findByRole("menu", { name: "Actions for AAAA" });

    // Even with focus back on the trigger, the open panel owns the arrows.
    const trigger = screen.getByRole("button", { name: "Actions for AAAA" });
    act(() => {
      trigger.focus();
    });
  },
  burstMoveDown = function burstMoveDown(container: LockedHTMLElement): void {
    const row = focusRow(container, "AAAA");

    // Fire the repeats synchronously, before the debounce window closes: one
    // Request must carry the whole burst.
    act(() => {
      fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
      fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
    });
  },
  menuSupport = {
    bulkMoveDownWhileSaving,
    burstMoveDown,
    expectBulkBarMovesDisabled,
    expectBulkBottomEdgeDisabled,
    expectBulkTopEdgeDisabled,
    expectFirstRowMenuEdgeState,
    expectGappedBulkBarDisabled,
    getBulkMoveDownButton,
    mockDeferredBulkReorder,
    moveRowThroughMenu,
    moveRowViaMenu,
    openRowMenu,
    openRowMenuAndRefocusTrigger,
    selectAndBulkMoveDown,
  };

export default menuSupport;
