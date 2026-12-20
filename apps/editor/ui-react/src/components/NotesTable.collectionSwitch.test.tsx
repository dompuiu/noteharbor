import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NotesTable } from "./NotesTable";
import { makeCollection, makeNote } from "../test/fixtures";

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  reorderNotes: vi.fn(),
}));

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 })),
  NOTE_ID_STRIDE = 100,
  SCROLL_LEFT_OFFSET = 400,
  SCROLL_TOP_OFFSET = 200,
  scrollToOffsetMock = vi.fn(),
  notePayload = function notePayload(
    id: number,
    collectionId: number,
  ): ReturnType<typeof makeNote> {
    return makeNote({
      collection_id: collectionId,
      denomination: `C${collectionId}-N${id}`,
      display_order: 1,
      id,
    });
  };

vi.mock("../lib/useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * ROW_HEIGHT,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        end: (index + 1) * ROW_HEIGHT,
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
      })),
    measureElement: () => {},
    scrollToIndex: () => {},
    scrollToOffset: (...args: [number]) => {
      scrollToOffsetMock(...args);
    },
  }),
}));

import { getNotes } from "../lib/api";

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.mocked(getNotes).mockImplementation((collectionId) => {
    // eslint-disable-next-line unicorn/prefer-default-parameters -- callback gets null for the default collection
    const requestedId = collectionId ?? 1;
    return Promise.resolve({
      notes: [notePayload(requestedId * NOTE_ID_STRIDE + 1, requestedId)],
    });
  });
});

describe("NotesTable collection switch scroll reset", () => {
  test("switching collections resets horizontal and vertical scroll to the start", async () => {
    expect.hasAssertions();

    const { container, rerender } = render(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 1, name: "First" })}
          collectionId={1}
          collections={[
            makeCollection({ id: 1, name: "First" }),
            makeCollection({ id: 2, name: "Second" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );

    await screen.findByText("C1-N101");

    {
      const scroller = container.querySelector<HTMLElement>(".table-scroll-x");

      expect(scroller).not.toBeNull();

      if (!scroller) {
        throw new Error("missing .table-scroll-x scroller");
      }

      // Simulate the user having panned right and scrolled down in the first
      // Collection. One scroller owns both axes.
      scroller.scrollLeft = SCROLL_LEFT_OFFSET;
      scroller.scrollTop = SCROLL_TOP_OFFSET;

      expect(scroller.scrollLeft).toBe(SCROLL_LEFT_OFFSET);
      expect(scroller.scrollTop).toBe(SCROLL_TOP_OFFSET);
    }

    scrollToOffsetMock.mockClear();

    rerender(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 2, name: "Second" })}
          collectionId={2}
          collections={[
            makeCollection({ id: 1, name: "First" }),
            makeCollection({ id: 2, name: "Second" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );

    await screen.findByText("C2-N201");

    await waitFor(() => {
      const next = container.querySelector(".table-scroll-x");

      expect(next?.scrollLeft).toBe(0);
      expect(next?.scrollTop).toBe(0);
    });

    // The virtualized rows render through the table scroller, so its offset
    // Has to reset too — otherwise the new collection opens part-way down its
    // Rows.
    expect(scrollToOffsetMock).toHaveBeenCalledWith(0);
  });

  test("switching collections closes and clears the find bar", async () => {
    expect.hasAssertions();

    const { container, rerender } = render(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 1, name: "First" })}
          collectionId={1}
          collections={[
            makeCollection({ id: 1, name: "First" }),
            makeCollection({ id: 2, name: "Second" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );

    await screen.findByText("C1-N101");
    {
      const user = userEvent.setup();
      await user.keyboard("{Control>}f{/Control}");
      {
        const input = await screen.findByRole("searchbox", {
          name: "Find notes in this view",
        });
        await waitFor(() => expect(input).toHaveFocus());
        await user.type(input, "C1");
      }

      await waitFor(() => {
        expect(screen.getByText("1 of 1")).toBeInTheDocument();
      });

      rerender(
        <MemoryRouter>
          <NotesTable
            collection={makeCollection({ id: 2, name: "Second" })}
            collectionId={2}
            collections={[
              makeCollection({ id: 1, name: "First" }),
              makeCollection({ id: 2, name: "Second" }),
            ]}
            collectionsError=""
            loadingCollections={false}
          />
        </MemoryRouter>,
      );

      await screen.findByText("C2-N201");

      expect(
        screen.queryByRole("search", { name: "Find in this view" }),
      ).not.toBeInTheDocument();
      expect(container.querySelectorAll("tbody mark")).toHaveLength(0);

      // The new collection opens with an empty find, not the last query.
      await user.keyboard("{Control>}f{/Control}");
    }

    expect(
      await screen.findByRole("searchbox", { name: "Find notes in this view" }),
    ).toHaveValue("");
  });

  test("a deleted collection drops its saved table structure", async () => {
    expect.hasAssertions();

    const savedStructure = JSON.stringify({
      sortDirection: "asc",
      sortKey: "id",
      visibleColumnKeys: ["id", "denomination"],
    });
    window.localStorage.setItem("noteharbor.notesTableState.1", savedStructure);
    window.localStorage.setItem("noteharbor.notesTableState.2", savedStructure);

    {
      const collections = [
          makeCollection({ id: 1, name: "First" }),
          makeCollection({ id: 2, name: "Second" }),
        ],
        tableFor = (collectionIds: number[]) => (
          <MemoryRouter>
            <NotesTable
              collection={collections[0]}
              collectionId={1}
              collections={collections.filter((collection) =>
                collectionIds.includes(collection.id),
              )}
              collectionsError=""
              loadingCollections={false}
            />
          </MemoryRouter>
        ),
        { rerender } = render(tableFor([1, 2]));
      await screen.findByText("C1-N101");

      rerender(tableFor([1]));
    }

    await waitFor(() => {
      expect(
        window.localStorage.getItem("noteharbor.notesTableState.2"),
      ).toBeNull();
    });

    expect(
      window.localStorage.getItem("noteharbor.notesTableState.1"),
    ).not.toBeNull();
  });
});
