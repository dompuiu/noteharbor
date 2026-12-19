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

const scrollToOffsetMock = vi.fn();

vi.mock("../lib/useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: index,
        size: 43,
        start: index * 43,
        end: (index + 1) * 43,
      })),
    getTotalSize: () => count * 43,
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

function notePayload(
  id: number,
  collectionId: number,
): ReturnType<typeof makeNote> {
  return makeNote({
    id,
    collection_id: collectionId,
    display_order: 1,
    denomination: `C${collectionId}-N${id}`,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.mocked(getNotes).mockImplementation((collectionId) => {
    // eslint-disable-next-line unicorn/prefer-default-parameters -- callback gets null for the default collection
    const requestedId = collectionId ?? 1;
    return Promise.resolve({
      notes: [notePayload(requestedId * 100 + 1, requestedId)],
    });
  });
});

describe("NotesTable collection switch scroll reset", () => {
  test("switching collections resets horizontal and vertical scroll to the start", async () => {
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

    const scroller = container.querySelector<HTMLElement>(".table-scroll-x");
    expect(scroller).not.toBeNull();

    if (!scroller) {
      throw new Error("missing .table-scroll-x scroller");
    }

    // Simulate the user having panned right and scrolled down in the first
    // collection. One scroller owns both axes.
    scroller.scrollLeft = 400;
    scroller.scrollTop = 200;
    expect(scroller.scrollLeft).toBe(400);
    expect(scroller.scrollTop).toBe(200);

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
    // has to reset too — otherwise the new collection opens part-way down its
    // rows.
    expect(scrollToOffsetMock).toHaveBeenCalledWith(0);
  });

  test("switching collections closes and clears the find bar", async () => {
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
    const user = userEvent.setup();
    await user.keyboard("{Control>}f{/Control}");
    const input = await screen.findByRole("searchbox", {
      name: "Find notes in this view",
    });
    await waitFor(() => expect(input).toHaveFocus());
    await user.type(input, "C1");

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
    expect(
      await screen.findByRole("searchbox", { name: "Find notes in this view" }),
    ).toHaveValue("");
  });

  test("a deleted collection drops its saved table structure", async () => {
    const savedStructure = JSON.stringify({
      sortKey: "id",
      sortDirection: "asc",
      visibleColumnKeys: ["id", "denomination"],
    });
    window.localStorage.setItem("noteharbor.notesTableState.1", savedStructure);
    window.localStorage.setItem("noteharbor.notesTableState.2", savedStructure);

    const collections = [
      makeCollection({ id: 1, name: "First" }),
      makeCollection({ id: 2, name: "Second" }),
    ];
    const tableFor = (collectionIds: number[]) => (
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
    );

    const { rerender } = render(tableFor([1, 2]));
    await screen.findByText("C1-N101");

    rerender(tableFor([1]));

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
