import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import coreSupportModule from "./notes-table.keyboard.support";
import fixturesModule from "../support/fixtures";
import keyboardVirtualizerModule from "./notes-table.keyboard.virtualizer";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { closestRow, focusElementInAct, noteIn, pressKeys } = coreSupportModule,
  { virtualWindow } = keyboardVirtualizerModule,
  { makeCollection, makeNote } = fixturesModule,
  { getNotes, reorderNotes } = apiModule,
  THIRD_NOTE_ID = 3,
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("route-hash").textContent;
  },
  tableTree = function tableTree(): JSX.Element {
    return (
      <MemoryRouter>
        <LocationProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>
    );
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(tableTree());
  },
  findRow = async function findRow(): Promise<HTMLTableRowElement> {
    const denomination = await screen.findByText("ZZTEST");
    return closestRow(denomination);
  },
  notePayload = function notePayload(
    id: number,
    denomination: string,
    images: DomainTypes.Note["images"] = [],
  ): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
      images,
      url: `https://example.test/note/${id}`,
    });
  },
  rowWithText = async function rowWithText(
    text: string,
  ): Promise<HTMLTableRowElement> {
    return closestRow(await screen.findByText(text));
  },
  setupTable = function setupTable(
    notes?: readonly DomainTypes.Note[],
  ): UserEvent {
    if (notes) {
      vi.mocked(getNotes).mockResolvedValue({ notes });
    }
    renderTable();
    return userEvent.setup();
  },
  setupTableView = function setupTableView(
    notes?: readonly DomainTypes.Note[],
  ): { user: UserEvent; view: ReturnType<typeof render> } {
    if (notes) {
      vi.mocked(getNotes).mockResolvedValue({ notes });
    }
    const view = renderTable();
    return { user: userEvent.setup(), view };
  },
  pressAndExpectHash = async function pressAndExpectHash(
    user: UserEvent,
    key: string,
    hashText: string,
  ): Promise<void> {
    await user.keyboard(key);
    await waitFor(() => {
      expect(currentHash()).toContain(hashText);
    });
  },
  clickRowAndExpectHash = async function clickRowAndExpectHash(
    user: UserEvent,
  ): Promise<void> {
    await user.click(await rowWithText("AAAA"));
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });
  },
  pressKeysAndExpectHash = async function pressKeysAndExpectHash(
    user: UserEvent,
    keys: readonly string[],
    hashText: string,
  ): Promise<void> {
    await pressKeys(user, keys);

    expect(currentHash()).toContain(hashText);
  },
  pressKeysAndWaitForFocus = async function pressKeysAndWaitForFocus(
    user: UserEvent,
    keys: readonly string[],
    row: LockedHTMLElement,
  ): Promise<void> {
    await pressKeys(user, keys);
    await waitFor(() => {
      expect(row).toHaveFocus();
    });
  },
  scrollVirtualWindow = function scrollVirtualWindow(
    rerender: ReturnType<typeof renderTable>["rerender"],
    start: number,
  ): void {
    virtualWindow.start = start;
    rerender(tableTree());
  },
  focusRowByText = async function focusRowByText(text: string): Promise<void> {
    const row = await rowWithText(text);
    focusElementInAct(row);
  },
  returnRowAfterVirtualScroll = async function returnRowAfterVirtualScroll(
    rerender: ReturnType<typeof renderTable>["rerender"],
    start: number,
    text: string,
  ): Promise<HTMLTableRowElement> {
    scrollVirtualWindow(rerender, start);
    await waitFor(() => {
      expect(screen.queryByText(text)).not.toBeInTheDocument();
    });
    scrollVirtualWindow(rerender, 0);
    const restoredRow = await rowWithText(text);
    await waitFor(() => {
      expect(restoredRow).toHaveFocus();
    });
    return restoredRow;
  },
  mockReorderResponse = function mockReorderResponse(
    notes: readonly DomainTypes.Note[],
  ): void {
    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      const returnValue = Promise.resolve({
        notes: ids.map((id) => noteIn(notes, id)),
      });
      return returnValue;
    });
  },
  expectShiftArrowDownKeepsRow = async function expectShiftArrowDownKeepsRow(
    user: UserEvent,
    row: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

    expect(row).toHaveFocus();
    expect(reorderNotes).not.toHaveBeenCalled();
  },
  setupTest = function setupTest(): void {
    virtualWindow.start = 0;
    virtualWindow.end = Number.POSITIVE_INFINITY;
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
    vi.mocked(getNotes).mockResolvedValue({
      notes: [notePayload(1, "ZZTEST")],
    });
  },
  threeNotes = [
    notePayload(1, "AAAA"),
    notePayload(2, "BBBB"),
    notePayload(THIRD_NOTE_ID, "CCCC"),
  ],
  setupThreeNotes = function setupThreeNotes(): void {
    setupTest();
    vi.mocked(getNotes).mockResolvedValue({ notes: threeNotes });
  },
  tableSupportModule = {
    FakeResizeObserver,
    LocationProbe,
    THIRD_NOTE_ID,
    clickRowAndExpectHash,
    currentHash,
    expectShiftArrowDownKeepsRow,
    findRow,
    focusRowByText,
    mockReorderResponse,
    notePayload,
    pressAndExpectHash,
    pressKeysAndExpectHash,
    pressKeysAndWaitForFocus,
    renderTable,
    reorderNotes,
    returnRowAfterVirtualScroll,
    rowWithText,
    scrollVirtualWindow,
    setupTable,
    setupTableView,
    setupTest,
    setupThreeNotes,
    tableTree,
    threeNotes,
  };

export default tableSupportModule;
