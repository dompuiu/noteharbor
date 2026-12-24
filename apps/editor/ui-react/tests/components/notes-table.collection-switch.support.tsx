import { expect, vi } from "vitest";
import { type render, screen, waitFor } from "@testing-library/react";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import collectionSwitchVirtualizer from "./notes-table.collection-switch.virtualizer";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

const { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule,
  { scrollToOffsetMock } = collectionSwitchVirtualizer,
  NOTE_ID_STRIDE = 100,
  SCROLL_LEFT_OFFSET = 400,
  SCROLL_TOP_OFFSET = 200,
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
  collectionOptions = function collectionOptions(): ReturnType<
    typeof makeCollection
  >[] {
    return [
      makeCollection({ id: 1, name: "First" }),
      makeCollection({ id: 2, name: "Second" }),
    ];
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
          collections={collectionOptions()}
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
  expectSwitchedCollectionFindCleared =
    async function expectSwitchedCollectionFindCleared(
      container: LockedHTMLElement,
      user: Awaited<ReturnType<typeof userEvent.setup>>,
    ): Promise<void> {
      expect(
        screen.queryByRole("search", { name: "Find in this view" }),
      ).not.toBeInTheDocument();
      expect(container.querySelectorAll(":scope tbody mark")).toHaveLength(0);

      // The new collection opens with an empty find, not the last query.
      await user.keyboard("{Control>}f{/Control}");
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
    await expectSwitchedCollectionFindCleared(container, user);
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
  },
  support = {
    collectionTable,
    expectScrollReset,
    panTableScroller,
    scrollToOffsetMock,
    setupTest,
    switchCollectionsWithFindOpen,
  };

export default support;
