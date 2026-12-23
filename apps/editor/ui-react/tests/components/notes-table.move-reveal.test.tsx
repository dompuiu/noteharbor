import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

// Layout numbers shared by the hoisted virtualizer mock and the assertions.
const {
    rowHeight,
    viewportHeight,
    COLLECTION_ID_SEGMENT_INDEX,
    FIRST_DESTINATION_NOTE_ID,
  } = vi.hoisted(() => {
    const returnValue = {
      COLLECTION_ID_SEGMENT_INDEX: 3,
      FIRST_DESTINATION_NOTE_ID: 101,
      rowHeight: 45,
      viewportHeight: 600,
    };
    return returnValue;
  }),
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
  };

// The reveal only matters with real windowing: a moved note outside the
// Rendered window has to be scrolled in before it can take focus.
vi.mock("../../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("../support/windowed-virtualizer");

  return {
    default: makeWindowedVirtualizer({ overscan: 5, rowHeight }),
  };
});

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      moveNotes: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

{
  class FakeResizeObserver {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  }

  let notesByCollection: Record<number, DomainTypes.Note[]> = {};

  const { makeCollection, makeNote } = fixturesModule,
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
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      localStorage.clear();
      vi.stubGlobal("ResizeObserver", FakeResizeObserver);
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

      notesByCollection = {
        1: Array.from({ length: 40 }, (_, index) =>
          note(index + 1, 1, index + 1),
        ),
        2: Array.from({ length: 30 }, (_, index) =>
          note(FIRST_DESTINATION_NOTE_ID + index, 2, index + 1),
        ),
      };

      vi.mocked(getNotes).mockImplementation(async (collectionId) => {
        await Promise.resolve();
        let id = 0;
        if (typeof collectionId === "number") {
          id = collectionId;
        }

        return {
          notes: [...(notesByCollection[id] ?? [])],
        };
      });

      // A move keeps the ids and appends the group to the destination, so the
      // Redirected table really has to travel to the bottom to show it.
      vi.mocked(moveNotes).mockImplementation(
        async ({ ids, sourceCollectionId: from, targetCollectionId: to }) => {
          await Promise.resolve();
          const moving = notesByCollection[from].filter((note) =>
            ids.includes(note.id),
          );

          notesByCollection[from] = notesByCollection[from].filter(
            (note) => !ids.includes(note.id),
          );
          notesByCollection[to] = [
            ...notesByCollection[to],
            ...moving.map((note, index) => {
              const returnValue = {
                ...note,
                collection_id: to,
                display_order: notesByCollection[to].length + index + 1,
              };
              return returnValue;
            }),
          ];

          return { notes: moving };
        },
      );
    },
    // The table reads its collection from the route, as CollectionScreen does, so
    // A redirect really swaps the notes load the way the app does.
    RoutedTable = function RoutedTable(): JSX.Element {
      const location = useLocation();
      {
        const collectionId = Number(
          location.pathname.split("/")[COLLECTION_ID_SEGMENT_INDEX],
        );
        {
          const collection =
            collections.find((entry) => entry.id === collectionId) ??
            collections[0];

          return (
            <NotesTable
              collection={collection}
              collectionId={collection.id}
              collections={collections}
              collectionsError=""
              loadingCollections={false}
            />
          );
        }
      }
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
            notesByCollection[1].length * rowHeight,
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
    };

  describe("arriving in the destination collection after a move", () => {
    test("the moved notes are scrolled into view and the first one takes focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          container = await renderTableWithSourceMetrics();

        // Move two neighbouring rows to the end of a list that is longer than the
        // Window, so the reveal cannot be satisfied without scrolling.
        await moveSelectedNotesToOtherCollection(user);

        // The fresh table opened at the top, and the moved notes sit at the end
        // Of the destination: the reveal has to scroll down to them (a real
        // Browser clamps that request to the last screen of rows).
        await waitForDestinationScroll(container);
        await flushFrame();
        await waitForMovedRowFocus();

        expect(screen.getByText("NOTE-4")).toBeInTheDocument();
      });
    });

    test("a single note from the row menu lands in view and takes focus too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          container = await renderTableWithSourceMetrics();

        await moveNoteViaRowMenuToOtherCollection(user);
        await waitForDestinationScroll(container);
        await flushFrame();
        await waitForMovedRowFocus();
      });
    });
  });
}
