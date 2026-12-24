import { expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import moveDialogSupport from "./notes-table.move-dialog.support";
import notesTableStateModule from "../../src/lib/notes-table-state";
import selectFieldModule from "../support/select-field";

const {
    FIRST_TARGET_NOTE_ID,
    MOVE_TO_SEPARATOR_DISTANCE,
    SECOND_TARGET_NOTE_ID,
    THIRD_NOTE_ID,
    TRAILING_MENU_ITEM_COUNT,
    LocationProbe,
    currentRoute,
    noteById,
    openRowMenu,
    requireElement,
    selectNote,
  } = moveDialogSupport,
  { makeCollection, makeNote } = fixturesModule,
  { chooseSelectOption } = selectFieldModule,
  { getNotes, moveNotes } = apiModule,
  { defaultTableState } = notesTableStateModule,
  collections = [
    makeCollection({ id: 1, name: "Test" }),
    makeCollection({ id: 2, name: "Other" }),
  ],
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
    });
  },
  stubDialogGeometry = function stubDialogGeometry(): void {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
  },
  stubDialogGetNotesApi = function stubDialogGetNotesApi(
    notesDatabase: readonly DomainTypes.Note[],
    targetNotes: readonly DomainTypes.Note[],
  ): void {
    vi.mocked(getNotes).mockImplementation(async (collectionId) => {
      await Promise.resolve();
      let notesValue = [...notesDatabase];
      if (collectionId === 2) {
        notesValue = [...targetNotes];
      }
      return {
        notes: notesValue,
      };
    });
  },
  stubDialogMoveNotesApi = function stubDialogMoveNotesApi(
    notesDatabase: readonly DomainTypes.Note[],
  ): void {
    vi.mocked(moveNotes).mockImplementation(async ({ ids }) => {
      await Promise.resolve();
      const returnValue = {
        notes: ids.map((id) => {
          const returnValue = {
            ...noteById(notesDatabase, id),
            collection_id: 2,
          };
          return returnValue;
        }),
      };
      return returnValue;
    });
  },
  setupTest = function setupTest(): void {
    const notesDatabase = [
        note(1, "AAAA"),
        note(2, "BBBB"),
        note(THIRD_NOTE_ID, "CCCC"),
      ],
      targetNotes = [
        note(FIRST_TARGET_NOTE_ID, "TARGET-1"),
        note(SECOND_TARGET_NOTE_ID, "TARGET-2"),
      ];
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubDialogGeometry();
    stubDialogGetNotesApi(notesDatabase, targetNotes);
    stubDialogMoveNotesApi(notesDatabase);
  },
  renderTable = function renderTable({
    collectionList = collections,
  }: {
    readonly collectionList?: readonly DomainTypes.Collection[];
  } = {}): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <LocationProbe />
        <NotesTable
          collection={collectionList[0]}
          collectionId={collectionList[0].id}
          collections={collectionList}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  bulkBarButtonLabels = function bulkBarButtonLabels(): readonly (
    | string
    | null
  )[] {
    const bar = screen.getByRole("region", { name: "Selection actions" });
    return within(domTypeGuards.requireHTMLElement(bar))
      .getAllByRole("button")
      .map(
        (button: LockedHTMLElement) =>
          button.getAttribute("aria-label") ?? button.textContent,
      );
  },
  expectBulkBarWithMoveAction = async function expectBulkBarWithMoveAction(
    user: UserEvent,
  ): Promise<void> {
    const { unmount } = renderTable();
    await selectNote(user);

    expect(bulkBarButtonLabels()).toStrictEqual([
      "Move 1 selected note up",
      "Move 1 selected note down",
      "Move to…",
      "Tags…",
      "Ownership…",
      "Delete",
      "Clear selection",
    ]);

    unmount();
  },
  rowMenuLabels = function rowMenuLabels(
    menu: LockedHTMLElement,
  ): readonly (string | null)[] {
    return within(domTypeGuards.requireHTMLElement(menu))
      .getAllByRole("menuitem")
      .map((item: LockedHTMLElement) => item.textContent);
  },
  expectMenuItemsAroundSeparator = function expectMenuItemsAroundSeparator(
    children: readonly LockedElement[],
    separatorIndex: number,
  ): void {
    expect(separatorIndex).toBeGreaterThan(0);
    expect(children[separatorIndex - 1].textContent).toContain("Move down");
    expect(
      children[separatorIndex - MOVE_TO_SEPARATOR_DISTANCE].textContent,
    ).toContain("Move to…");
    expect(children[separatorIndex + 1].textContent).toContain("Delete");
  },
  expectRowMenuMovePlacement = function expectRowMenuMovePlacement(
    menu: LockedHTMLElement,
  ): void {
    const children = [...menu.children],
      separatorIndex = children.findIndex(
        (child) => child.className === "row-actions-menu-separator",
      );

    expect(rowMenuLabels(menu).slice(-TRAILING_MENU_ITEM_COUNT)).toStrictEqual([
      "Move to…",
      "Move up",
      "Move down",
      "Delete",
    ]);

    expectMenuItemsAroundSeparator(children, separatorIndex);
  },
  expectSingleRowMenuNoMove = async function expectSingleRowMenuNoMove(
    user: UserEvent,
  ): Promise<void> {
    const singleMenu = await openRowMenu(user, "AAAA");

    expect(
      within(singleMenu).queryByRole("menuitem", { name: "Move to…" }),
    ).not.toBeInTheDocument();
    expect(
      within(singleMenu).getByRole("menuitem", { name: "Delete" }),
    ).toBeInTheDocument();
  },
  chooseBeforePosition = async function chooseBeforePosition(
    user: UserEvent,
  ): Promise<void> {
    await chooseSelectOption(
      user,
      "Position in collection",
      "Before a note...",
    );
  },
  pickReferenceNote = async function pickReferenceNote(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const picker = await within(
      domTypeGuards.requireHTMLElement(dialog),
    ).findByText("TARGET-1");
    await user.click(
      requireElement(picker.closest("button"), "note picker button"),
    );
  },
  expectStayedOnTableWithSelectionCleared =
    function expectStayedOnTableWithSelectionCleared(): void {
      expect(moveNotes).not.toHaveBeenCalled();
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(currentRoute()).toBe("/catalog/collections/1/view");
      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).not.toBeInTheDocument();
    },
  moveDialogHarness = {
    chooseBeforePosition,
    chooseSelectOption,
    collections,
    defaultTableState,
    expectBulkBarWithMoveAction,
    expectRowMenuMovePlacement,
    expectSingleRowMenuNoMove,
    expectStayedOnTableWithSelectionCleared,
    getNotes,
    moveNotes,
    pickReferenceNote,
    renderTable,
    setupTest,
  };

export default moveDialogHarness;
