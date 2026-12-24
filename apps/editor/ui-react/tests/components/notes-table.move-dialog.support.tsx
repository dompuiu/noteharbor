import { screen, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import { useLocation } from "react-router-dom";

const THIRD_NOTE_ID = 3,
  FIRST_TARGET_NOTE_ID = 10,
  SECOND_TARGET_NOTE_ID = 11,
  TRAILING_MENU_ITEM_COUNT = 4,
  MOVE_TO_SEPARATOR_DISTANCE = 3,
  noteById = function noteById(
    notes: readonly DomainTypes.Note[],
    id: number,
  ): DomainTypes.Note {
    const found = notes.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`missing note ${id}`);
    }

    return found;
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  storedState = function storedState(key: string): string {
    const value = localStorage.getItem(key);
    if (value === null) {
      throw new Error(`missing stored state ${key}`);
    }

    return value;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <div data-testid="route">
        {location.pathname}
        {location.search}
        {location.hash}
      </div>
    );
  },
  currentRoute = function currentRoute(): string {
    return screen.getByTestId("route").textContent;
  },
  openRowMenu = async function openRowMenu(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    return screen.findByRole("menu", { name: `Actions for ${denomination}` });
  },
  openBulkMove = async function openBulkMove(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await screen.findByText("AAAA");
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
    await user.click(screen.getByRole("button", { name: "Move to…" }));
    return screen.findByRole("dialog", { name: "Move note" });
  },
  selectNote = async function selectNote(user: UserEvent): Promise<void> {
    await screen.findByText("AAAA");
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
  },
  expectSingleCollectionBulkBar =
    function expectSingleCollectionBulkBar(): void {
      const singleBar = screen.getByRole("region", {
        name: "Selection actions",
      });

      expect(
        within(singleBar).queryByRole("button", { name: "Move to…" }),
      ).not.toBeInTheDocument();
      expect(
        within(singleBar).getByRole("button", { name: "Delete" }),
      ).toBeInTheDocument();
    },
  selectNotesForMove = async function selectNotesForMove(
    user: UserEvent,
    denominations: readonly string[],
  ): Promise<void> {
    await screen.findByText("AAAA");
    for (const denomination of denominations) {
      // eslint-disable-next-line eslint/no-await-in-loop -- One user-event instance clicks rows in order.
      await user.click(
        screen.getByRole("checkbox", { name: `Select ${denomination}` }),
      );
    }
    await user.click(screen.getByRole("button", { name: "Move to…" }));
  },
  expectBulkMoveDefaults = function expectBulkMoveDefaults(
    dialog: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("combobox", {
        name: "Collection",
      }),
    ).toHaveValue("Other");
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("combobox", {
        name: "Position in collection",
      }),
    ).toHaveValue("End of collection");
  },
  expectMoveDisabledWithoutReference =
    function expectMoveDisabledWithoutReference(
      dialog: LockedHTMLElement,
    ): void {
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Move",
        }),
      ).toBeDisabled();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByText(
          "Select a reference note from the list below.",
        ),
      ).toBeInTheDocument();
    },
  moveWithoutRedirect = async function moveWithoutRedirect(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: "Show Other after moving",
      }),
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Move",
      }),
    );
  },
  moveDialogSupport = {
    FIRST_TARGET_NOTE_ID,
    LocationProbe,
    MOVE_TO_SEPARATOR_DISTANCE,
    SECOND_TARGET_NOTE_ID,
    THIRD_NOTE_ID,
    TRAILING_MENU_ITEM_COUNT,
    currentRoute,
    expectBulkMoveDefaults,
    expectMoveDisabledWithoutReference,
    expectSingleCollectionBulkBar,
    moveWithoutRedirect,
    noteById,
    openBulkMove,
    openRowMenu,
    requireElement,
    selectNote,
    selectNotesForMove,
    storedState,
  };

export default moveDialogSupport;
