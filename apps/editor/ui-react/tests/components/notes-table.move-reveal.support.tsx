import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import type userEvent from "@testing-library/user-event";

const notesState: {
    byCollection: Record<number, DomainTypes.Note[]>;
  } = {
    byCollection: {},
  },
  {
    rowHeight,
    viewportHeight,
    COLLECTION_ID_SEGMENT_INDEX,
    FIRST_DESTINATION_NOTE_ID,
  } = {
    COLLECTION_ID_SEGMENT_INDEX: 3,
    FIRST_DESTINATION_NOTE_ID: 101,
    rowHeight: 45,
    viewportHeight: 600,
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
  flushFrame = async function flushFrame(): Promise<void> {
    await act(async () => {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    });
  },
  moveSelectedNotesToOtherCollection =
    async function moveSelectedNotesToOtherCollection(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      await user.click(screen.getByRole("checkbox", { name: "Select NOTE-3" }));
      await user.click(screen.getByRole("checkbox", { name: "Select NOTE-4" }));
      await user.click(screen.getByRole("button", { name: "Move to…" }));

      const dialog = await screen.findByRole("dialog", {
        name: "Move 2 notes",
      });
      await user.click(within(dialog).getByRole("button", { name: "Move" }));
    },
  moveNoteViaRowMenuToOtherCollection =
    async function moveNoteViaRowMenuToOtherCollection(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      await user.click(
        screen.getByRole("button", { name: "Actions for NOTE-3" }),
      );
      await user.click(screen.getByRole("menuitem", { name: "Move to…" }));

      const dialog = await screen.findByRole("dialog", {
        name: "Move note",
      });
      await user.click(within(dialog).getByRole("button", { name: "Move" }));
    },
  waitForMovedRowFocus = async function waitForMovedRowFocus(): Promise<void> {
    const movedText = await screen.findByText("NOTE-3"),
      movedRow = movedText.closest("tr");

    await waitFor(() => {
      expect(document.activeElement).toBe(movedRow);
    });
  },
  { makeCollection, makeNote } = fixturesModule,
  { getNotes, moveNotes } = apiModule,
  collections = [
    makeCollection({ id: 1, name: "Test" }),
    makeCollection({ id: 2, name: "Other" }),
  ],
  note = function note(
    id: number,
    collectionId: number,
    displayOrder: number,
  ): DomainTypes.Note {
    return makeNote({
      collection_id: collectionId,
      denomination: `NOTE-${id}`,
      display_order: displayOrder,
      id,
    });
  },
  stubViewportGeometry = function stubViewportGeometry(): void {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: viewportHeight,
      height: viewportHeight,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
  },
  seedCollectionNotes = function seedCollectionNotes(): void {
    notesState.byCollection = {
      1: Array.from({ length: 40 }, (_, index) =>
        note(index + 1, 1, index + 1),
      ),
      2: Array.from({ length: 30 }, (_, index) =>
        note(FIRST_DESTINATION_NOTE_ID + index, 2, index + 1),
      ),
    };
  },
  stubGetNotesApi = function stubGetNotesApi(): void {
    vi.mocked(getNotes).mockImplementation(async (collectionId) => {
      await Promise.resolve();
      let id = 0;
      if (typeof collectionId === "number") {
        id = collectionId;
      }

      return {
        notes: [...(notesState.byCollection[id] ?? [])],
      };
    });
  },
  movedNoteForDestination = function movedNoteForDestination(
    note: DomainTypes.Note,
    to: number,
    index: number,
  ): DomainTypes.Note {
    const returnValue = {
      ...note,
      collection_id: to,
      display_order: notesState.byCollection[to].length + index + 1,
    };
    return returnValue;
  },
  moveNotesBetweenCollections = function moveNotesBetweenCollections(
    ids: readonly number[],
    from: number,
    to: number,
  ): DomainTypes.Note[] {
    const moving = notesState.byCollection[from].filter((note) =>
      ids.includes(note.id),
    );
    notesState.byCollection[from] = notesState.byCollection[from].filter(
      (note) => !ids.includes(note.id),
    );
    notesState.byCollection[to] = [
      ...notesState.byCollection[to],
      ...moving.map((note, index) => movedNoteForDestination(note, to, index)),
    ];
    return moving;
  },
  stubMoveNotesApi = function stubMoveNotesApi(): void {
    // A move keeps the ids and appends the group to the destination, so the
    // Redirected table really has to travel to the bottom to show it.
    vi.mocked(moveNotes).mockImplementation(
      async ({ ids, sourceCollectionId: from, targetCollectionId: to }) => {
        await Promise.resolve();
        const moving = moveNotesBetweenCollections(ids, from, to);
        return { notes: moving };
      },
    );
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubViewportGeometry();
    seedCollectionNotes();
    stubGetNotesApi();
    stubMoveNotesApi();
  },
  collectionForPathname = function collectionForPathname(
    pathname: string,
  ): (typeof collections)[number] {
    const collectionId = Number(
      pathname.split("/")[COLLECTION_ID_SEGMENT_INDEX],
    );
    return (
      collections.find((entry) => entry.id === collectionId) ?? collections[0]
    );
  },
  // The table reads its collection from the route, as CollectionScreen does,
  // So a redirect really swaps the notes load the way the app does.
  RoutedTable = function RoutedTable(): JSX.Element {
    const location = useLocation(),
      collection = collectionForPathname(location.pathname);
    return (
      <NotesTable
        collection={collection}
        collectionId={collection.id}
        collections={collections}
        collectionsError=""
        loadingCollections={false}
      />
    );
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    const Table = RoutedTable;
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <Table />
      </MemoryRouter>,
    );
  },
  scrollerFor = function scrollerFor(container: LockedHTMLElement): Element {
    return requireElement(
      container.querySelector(".table-scroll-x"),
      "table scroller",
    );
  },
  setScrollMetrics = function setScrollMetrics(
    scroller: LockedElement,
    contentHeight: number,
  ): void {
    Object.defineProperties(scroller, {
      clientHeight: {
        configurable: true,
        value: viewportHeight,
      },
      scrollHeight: {
        configurable: true,
        value: contentHeight,
      },
    });
    dispatchEvent(new Event("resize"));
  },
  renderTableWithSourceMetrics =
    async function renderTableWithSourceMetrics(): Promise<HTMLElement> {
      const { container } = renderTable();
      await screen.findByText("NOTE-1");
      {
        const sourceScroller = scrollerFor(container);
        setScrollMetrics(
          sourceScroller,
          notesState.byCollection[1].length * rowHeight,
        );
        return container;
      }
    },
  waitForDestinationScroll = async function waitForDestinationScroll(
    container: LockedHTMLElement,
  ): Promise<void> {
    await screen.findByText("NOTE-101");

    const destinationScroller = scrollerFor(container);
    await waitFor(() => {
      expect(destinationScroller.scrollTop).toBeGreaterThan(0);
    });
    act(() => {
      destinationScroller.dispatchEvent(new Event("scroll"));
    });
  },
  support = {
    flushFrame,
    moveNoteViaRowMenuToOtherCollection,
    moveSelectedNotesToOtherCollection,
    renderTableWithSourceMetrics,
    setupTest,
    waitForDestinationScroll,
    waitForMovedRowFocus,
  };

export default support;
