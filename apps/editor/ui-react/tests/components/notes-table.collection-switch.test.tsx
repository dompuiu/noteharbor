import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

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
  },
  collectionName = function collectionName(collectionId: number): string {
    if (collectionId === 1) {
      return "First";
    }
    return "Second";
  },
  collectionTable = function collectionTable(
    collectionId: number,
  ): JSX.Element {
    return (
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({
            id: collectionId,
            name: collectionName(collectionId),
          })}
          collectionId={collectionId}
          collections={[
            makeCollection({ id: 1, name: "First" }),
            makeCollection({ id: 2, name: "Second" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>
    );
  },
  panTableScroller = function panTableScroller(
    container: LockedHTMLElement,
  ): void {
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
  },
  expectScrollReset = function expectScrollReset(
    container: LockedHTMLElement,
  ): void {
    const next = container.querySelector(".table-scroll-x");

    expect(next?.scrollLeft).toBe(0);
    expect(next?.scrollTop).toBe(0);
  },
  openFindBar = async function openFindBar(
    user: Awaited<ReturnType<typeof userEvent.setup>>,
  ): Promise<void> {
    await user.keyboard("{Control>}f{/Control}");

    const input = await screen.findByRole("searchbox", {
      name: "Find notes in this view",
    });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    await user.type(input, "C1");
  },
  switchCollectionsWithFindOpen = async function switchCollectionsWithFindOpen({
    container,
    rerender,
  }: {
    readonly container: LockedHTMLElement;
    readonly rerender: ReturnType<typeof render>["rerender"];
  }): Promise<void> {
    const user = userEvent.setup();
    await openFindBar(user);

    await waitFor(() => {
      expect(screen.getByText("1 of 1")).toBeInTheDocument();
    });

    rerender(collectionTable(2));

    await screen.findByText("C2-N201");

    expect(
      screen.queryByRole("search", { name: "Find in this view" }),
    ).not.toBeInTheDocument();
    expect(container.querySelectorAll(":scope tbody mark")).toHaveLength(0);

    // The new collection opens with an empty find, not the last query.
    await user.keyboard("{Control>}f{/Control}");
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.mocked(getNotes).mockImplementation(async (collectionId) => {
      await Promise.resolve();
      let requestedId = 1;
      if (typeof collectionId === "number") {
        requestedId = collectionId;
      }
      return {
        notes: [notePayload(requestedId * NOTE_ID_STRIDE + 1, requestedId)],
      };
    });
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: (arguments__0: number) => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: () => void;
        scrollToOffset: (arguments__0: number) => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
            const returnValue = Array.from({ length: count }, (_, index) => {
              const returnValue = {
                end: (index + 1) * ROW_HEIGHT,
                index,
                key: index,
                size: ROW_HEIGHT,
                start: index * ROW_HEIGHT,
              };
              return returnValue;
            });
            return returnValue;
          },
          measureElement: (): void => {},
          scrollToIndex: (): void => {},
          scrollToOffset: (...arguments_: readonly [number]): void => {
            scrollToOffsetMock(...arguments_);
          },
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("notes table collection switch scroll reset", () => {
  test("switching collections resets horizontal and vertical scroll to the start", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container, rerender } = render(collectionTable(1));

      await screen.findByText("C1-N101");
      panTableScroller(container);

      scrollToOffsetMock.mockClear();

      rerender(collectionTable(2));

      await screen.findByText("C2-N201");

      await waitFor(() => {
        expectScrollReset(container);
      });

      // The virtualized rows render through the table scroller, so its offset
      // Has to reset too — otherwise the new collection opens part-way down its
      // Rows.
      expect(scrollToOffsetMock).toHaveBeenCalledWith(0);
    });
  });

  test("switching collections closes and clears the find bar", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container, rerender } = render(collectionTable(1));

      await screen.findByText("C1-N101");
      await switchCollectionsWithFindOpen({ container, rerender });

      await expect(
        screen.findByRole("searchbox", { name: "Find notes in this view" }),
      ).resolves.toHaveValue("");
    });
  });

  test("a deleted collection drops its saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const savedStructure = JSON.stringify({
        sortDirection: "asc",
        sortKey: "id",
        visibleColumnKeys: ["id", "denomination"],
      });
      localStorage.setItem("noteharbor.notesTableState.1", savedStructure);
      localStorage.setItem("noteharbor.notesTableState.2", savedStructure);

      {
        const collections = [
            makeCollection({ id: 1, name: "First" }),
            makeCollection({ id: 2, name: "Second" }),
          ],
          tableFor = (collectionIds: readonly number[]): JSX.Element => {
            const returnValue = (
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
            return returnValue;
          },
          { rerender } = render(tableFor([1, 2]));
        await screen.findByText("C1-N101");

        rerender(tableFor([1]));
      }

      await waitFor(() => {
        expect(localStorage.getItem("noteharbor.notesTableState.2")).toBeNull();
      });

      expect(
        localStorage.getItem("noteharbor.notesTableState.1"),
      ).not.toBeNull();
    });
  });
});
