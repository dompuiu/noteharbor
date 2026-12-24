import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

var { makeCollection, makeNote } = fixturesModule,
  { deleteNote, getNote, getNotes, getTags } = apiModule;

const INITIAL_NOTE_COUNT = 3,
  THIRD_NOTE_ID = 3,
  notesState = { notes: [] as DomainTypes.Note[] },
  note = function note(
    id: number,
    denomination: string,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id, ...overrides });
  },
  requireNotesNote = function requireNotesNote(id: number): DomainTypes.Note {
    const found = notesState.notes.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  stubBoundingRect = function stubBoundingRect(): void {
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
  seedNotes = function seedNotes(): void {
    notesState.notes = [
      note(1, "AAAA", {
        catalog_number: "Fr. 1",
        url: "https://example.test/aaaa",
      }),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
  },
  mockGetNotes = function mockGetNotes(): void {
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesState.notes.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
  },
  mockGetNote = function mockGetNote(): void {
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...requireNotesNote(id) },
      };
      return returnValue;
    });
  },
  mockDeleteNote = function mockDeleteNote(): void {
    vi.mocked(deleteNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const removed = requireNotesNote(id);
      notesState.notes = notesState.notes.filter((entry) => entry.id !== id);
      return { note: removed };
    });
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubBoundingRect();
    seedNotes();
    mockGetNotes();
    mockGetNote();
    mockDeleteNote();
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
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
  rowFor = function rowFor(denomination: string): HTMLTableRowElement {
    return requireElement(
      screen.getByText(denomination).closest<HTMLTableRowElement>("tr"),
    );
  },
  preventNextNavigation = function preventNextNavigation(
    link: LockedHTMLElement,
  ): void {
    link.addEventListener(
      "click",
      (event: LockedDOMEvent) => {
        event.preventDefault();
      },
      {
        once: true,
      },
    );
  },
  openSourceLink = async function openSourceLink(
    user: UserEvent,
  ): Promise<HTMLElement> {
    const link = screen.getByRole("link", { name: "AAAA" });

    expect(link).toHaveAttribute("href", "https://example.test/aaaa");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");

    // Stop `jsdom` from attempting the new-tab navigation; the click must still
    // Bubble so this proves the row's slideshow handler is suppressed.
    preventNextNavigation(link);
    await user.click(link);
    return link;
  },
  semanticsSupport = {
    INITIAL_NOTE_COUNT,
    currentHash,
    openSourceLink,
    renderTable,
    requireElement,
    rowFor,
    setupTest,
  };

export default semanticsSupport;
