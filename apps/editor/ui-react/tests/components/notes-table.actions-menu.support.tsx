import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

var { makeCollection, makeNote } = fixturesModule,
  { deleteNote, getNote, getNotes, getTags } = apiModule;

interface VirtualItemSnapshot {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

const ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  NOTE_COUNT = 3,
  ROW_ACTION_COUNT = 8,
  REVEAL_SCROLL_LEFT = 800,
  SCROLLBAR_CLEARANCE = 32,
  REVEALED_SCROLL_LEFT = REVEAL_SCROLL_LEFT + SCROLLBAR_CLEARANCE,
  POSITION_LABELS: Record<string, string> = {
    after: "After a note...",
  },
  note = function note(
    id: number,
    denomination: string,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id, ...overrides });
  },
  requireElement = function requireElement<T>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  notesState: { database: DomainTypes.Note[] } = { database: [] },
  buildVirtualItems = function buildVirtualItems(
    count: number,
    rowHeight: number,
  ): VirtualItemSnapshot[] {
    const items = Array.from({ length: count }, (_, index) => {
      const item = {
        end: (index + 1) * rowHeight,
        index,
        key: index,
        size: rowHeight,
        start: index * rowHeight,
      };
      return item;
    });
    return items;
  },
  setupViewportMocks = function setupViewportMocks(): void {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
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
  seedNotesDatabase = function seedNotesDatabase(): void {
    notesState.database = [
      note(1, "AAAA", {
        catalog_number: "Fr. 1",
        url: "https://example.test/aaaa",
      }),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
  },
  setupGetNotesMock = function setupGetNotesMock(): void {
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesState.database.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
  },
  setupGetNoteMock = function setupGetNoteMock(): void {
    vi.mocked(getNote).mockImplementation(async (id: number) => {
      await Promise.resolve();
      const returnValue = {
        note: requireElement(
          notesState.database.find((entry) => entry.id === id),
          `note ${id}`,
        ),
      };
      return returnValue;
    });
  },
  setupDeleteNoteMock = function setupDeleteNoteMock(): void {
    vi.mocked(deleteNote).mockImplementation(async (id: number) => {
      await Promise.resolve();
      const removed = requireElement(
        notesState.database.find((entry) => entry.id === id),
        `note ${id}`,
      );

      notesState.database = notesState.database.filter(
        (entry) => entry.id !== id,
      );
      return { note: removed };
    });
  },
  setupTest = function setupTest(): void {
    setupViewportMocks();
    seedNotesDatabase();
    setupGetNotesMock();
    setupGetNoteMock();
    setupDeleteNoteMock();
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <LocationProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("route-hash").textContent;
  },
  actionsButton = function actionsButton(denomination: string): HTMLElement {
    return screen.getByRole("button", {
      name: `Actions for ${denomination}`,
    });
  },
  openMenu = async function openMenu(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(actionsButton(denomination));
    return screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });
  },
  expectCreateAfter = function expectCreateAfter(denomination: string): void {
    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toHaveValue(POSITION_LABELS.after);
    expect(
      document.querySelector(".position-picker-item.is-selected"),
    ).toHaveTextContent(denomination);
  },
  clickMenuItem = async function clickMenuItem(
    user: UserEvent,
    denomination: string,
    itemName: string,
  ): Promise<void> {
    const menu = await openMenu(user, denomination);
    await user.click(within(menu).getByRole("menuitem", { name: itemName }));
  },
  openMenuViaKeyboard = async function openMenuViaKeyboard(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    actionsButton(denomination).focus();
    await user.keyboard("{Enter}");
    return screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });
  },
  focusRowAndPressO = async function focusRowAndPressO(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    requireElement(
      screen.getByText(denomination).closest<HTMLElement>("tr"),
      `${denomination} row`,
    ).focus();
    await user.keyboard("o");
  },
  expectOpenSourceForUrlRow = async function expectOpenSourceForUrlRow(
    user: UserEvent,
  ): Promise<void> {
    const withUrl = await openMenu(user, "AAAA"),
      source = within(withUrl).getByRole("menuitem", { name: "Open source" });

    expect(source).toHaveAttribute("href", "https://example.test/aaaa");
    expect(source).toHaveAttribute("target", "_blank");
  },
  expectNoOpenSourceForRow = async function expectNoOpenSourceForRow(
    user: UserEvent,
  ): Promise<void> {
    const withoutUrl = await openMenu(user, "BBBB");

    expect(
      within(withoutUrl).queryByRole("menuitem", { name: "Open source" }),
    ).not.toBeInTheDocument();
  },
  expectFirstMenuItemsFocus = async function expectFirstMenuItemsFocus(
    user: UserEvent,
    items: readonly LockedHTMLElement[],
  ): Promise<void> {
    expect(items[0]).toHaveFocus();

    await user.keyboard("{ArrowDown}");

    expect(items[1]).toHaveFocus();

    await user.keyboard("{ArrowUp}");

    expect(items[0]).toHaveFocus();
  },
  expectEndHomeMenuFocus = async function expectEndHomeMenuFocus(
    user: UserEvent,
    items: readonly LockedHTMLElement[],
  ): Promise<void> {
    await user.keyboard("{End}");

    expect(items.at(-1)).toHaveFocus();

    await user.keyboard("{Home}");

    expect(items[0]).toHaveFocus();

    await user.keyboard("{ArrowDown}");

    expect(items[1]).toHaveFocus();
  },
  expectArrowMovesFocusToRow = async function expectArrowMovesFocusToRow(
    user: UserEvent,
    key: string,
    denomination: string,
  ): Promise<void> {
    actionsButton("BBBB").focus();
    await user.keyboard(key);

    expect(
      requireElement(screen.getByText(denomination).closest("tr"), "row"),
    ).toHaveFocus();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  },
  actionsMenuSupport = {
    NOTE_COUNT,
    POSITION_LABELS,
    REVEALED_SCROLL_LEFT,
    REVEAL_SCROLL_LEFT,
    ROW_ACTION_COUNT,
    ROW_HEIGHT,
    SCROLLBAR_CLEARANCE,
    THIRD_NOTE_ID,
    actionsButton,
    buildVirtualItems,
    clickMenuItem,
    currentHash,
    expectArrowMovesFocusToRow,
    expectCreateAfter,
    expectEndHomeMenuFocus,
    expectFirstMenuItemsFocus,
    expectNoOpenSourceForRow,
    expectOpenSourceForUrlRow,
    focusRowAndPressO,
    note,
    notesState,
    openMenu,
    openMenuViaKeyboard,
    renderTable,
    requireElement,
    setupTest,
  };

export default actionsMenuSupport;
