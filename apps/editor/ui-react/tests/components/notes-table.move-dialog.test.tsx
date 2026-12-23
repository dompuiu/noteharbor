import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import notesTableStateModule from "../../src/lib/notes-table-state";
import runWithSetupModule from "../support/run-with-setup";
import selectFieldModule from "../support/select-field";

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

const {
    ROW_HEIGHT,
    THIRD_NOTE_ID,
    FIRST_TARGET_NOTE_ID,
    SECOND_TARGET_NOTE_ID,
    TRAILING_MENU_ITEM_COUNT,
    MOVE_TO_SEPARATOR_DISTANCE,
  } = vi.hoisted(() => {
    const returnValue = {
      FIRST_TARGET_NOTE_ID: 10,
      MOVE_TO_SEPARATOR_DISTANCE: 3,
      ROW_HEIGHT: 43,
      SECOND_TARGET_NOTE_ID: 11,
      THIRD_NOTE_ID: 3,
      TRAILING_MENU_ITEM_COUNT: 4,
    };
    return returnValue;
  }),
  noteById = function noteById(
    notes: readonly DomainTypes.Note[],
    id: number,
  ): DomainTypes.Note {
    const found = notes.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`missing note ${id}`);
    }

    return found;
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
  storedState = function storedState(key: string): string {
    const value = localStorage.getItem(key);
    if (value === null) {
      throw new Error(`missing stored state ${key}`);
    }

    return value;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <div data-testid="route">
        {location.pathname}
        {location.search}
        {location.hash}
      </div>
    );
  },
  currentRoute = function currentRoute(): string {
    return screen.getByTestId("route").textContent;
  },
  openRowMenu = async function openRowMenu(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    return screen.findByRole("menu", { name: `Actions for ${denomination}` });
  },
  openBulkMove = async function openBulkMove(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await screen.findByText("AAAA");
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
    await user.click(screen.getByRole("button", { name: "Move to…" }));
    return screen.findByRole("dialog", { name: "Move note" });
  },
  selectNote = async function selectNote(user: UserEvent): Promise<void> {
    await screen.findByText("AAAA");
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
  },
  expectSingleCollectionBulkBar =
    function expectSingleCollectionBulkBar(): void {
      const singleBar = screen.getByRole("region", {
        name: "Selection actions",
      });

      expect(
        within(singleBar).queryByRole("button", { name: "Move to…" }),
      ).not.toBeInTheDocument();
      expect(
        within(singleBar).getByRole("button", { name: "Delete" }),
      ).toBeInTheDocument();
    },
  selectNotesForMove = async function selectNotesForMove(
    user: UserEvent,
    denominations: readonly string[],
  ): Promise<void> {
    await screen.findByText("AAAA");
    for (const denomination of denominations) {
      await user.click(
        screen.getByRole("checkbox", { name: `Select ${denomination}` }),
      );
    }
    await user.click(screen.getByRole("button", { name: "Move to…" }));
  },
  expectBulkMoveDefaults = function expectBulkMoveDefaults(
    dialog: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("combobox", {
        name: "Collection",
      }),
    ).toHaveValue("Other");
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("combobox", {
        name: "Position in collection",
      }),
    ).toHaveValue("End of collection");
  },
  expectMoveDisabledWithoutReference =
    function expectMoveDisabledWithoutReference(
      dialog: LockedHTMLElement,
    ): void {
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Move",
        }),
      ).toBeDisabled();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByText(
          "Select a reference note from the list below.",
        ),
      ).toBeInTheDocument();
    },
  moveWithoutRedirect = async function moveWithoutRedirect(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: "Show Other after moving",
      }),
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Move",
      }),
    );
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
      scrollToOffset: () => void;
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
        scrollToOffset: () => void;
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
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

{
  let notesDatabase: DomainTypes.Note[] = [],
    targetNotes: DomainTypes.Note[] = [];

  class FakeResizeObserver {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  }

  const { makeCollection, makeNote } = fixturesModule,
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
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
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

      notesDatabase = [
        note(1, "AAAA"),
        note(2, "BBBB"),
        note(THIRD_NOTE_ID, "CCCC"),
      ];
      targetNotes = [
        note(FIRST_TARGET_NOTE_ID, "TARGET-1"),
        note(SECOND_TARGET_NOTE_ID, "TARGET-2"),
      ];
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
    expectBulkBarWithMoveAction = async function expectBulkBarWithMoveAction(
      user: UserEvent,
    ): Promise<void> {
      const { unmount } = renderTable();
      await selectNote(user);
      {
        const bar = screen.getByRole("region", { name: "Selection actions" }),
          labels = within(bar)
            .getAllByRole("button")
            .map(
              (button: LockedHTMLElement) =>
                button.getAttribute("aria-label") ?? button.textContent,
            );

        expect(labels).toStrictEqual([
          "Move 1 selected note up",
          "Move 1 selected note down",
          "Move to…",
          "Tags…",
          "Ownership…",
          "Delete",
          "Clear selection",
        ]);
      }
      unmount();
    },
    expectRowMenuMovePlacement = function expectRowMenuMovePlacement(
      menu: LockedHTMLElement,
    ): void {
      const labels = within(domTypeGuards.requireHTMLElement(menu))
          .getAllByRole("menuitem")
          .map((item: LockedHTMLElement) => item.textContent),
        children = [...menu.children],
        separatorIndex = children.findIndex(
          (child) => child.className === "row-actions-menu-separator",
        );

      expect(labels.slice(-TRAILING_MENU_ITEM_COUNT)).toStrictEqual([
        "Move to…",
        "Move up",
        "Move down",
        "Delete",
      ]);
      expect(separatorIndex).toBeGreaterThan(0);
      expect(children[separatorIndex - 1].textContent).toContain("Move down");
      expect(
        children[separatorIndex - MOVE_TO_SEPARATOR_DISTANCE].textContent,
      ).toContain("Move to…");
      expect(children[separatorIndex + 1].textContent).toContain("Delete");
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
      };

  describe("moving notes from the table", () => {
    test("the bulk bar puts Move to… before Delete, and hides it with one collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await expectBulkBarWithMoveAction(user);
        renderTable({ collectionList: [collections[0]] });
        await selectNote(user);
        expectSingleCollectionBulkBar();
      });
    });

    test("the row menu keeps Move to… above the rule that sets Delete apart", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        {
          const { unmount } = renderTable();

          {
            const menu = await openRowMenu(user, "AAAA");
            expectRowMenuMovePlacement(menu);
          }
          unmount();
        }

        renderTable({ collectionList: [collections[0]] });
        await expectSingleRowMenuNoMove(user);
      });
    });

    test("a bulk move keeps the table's order and redirects by default", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        // Tick the later row first: the dialog must follow the table, not the
        // Order the checkboxes were clicked.
        await selectNotesForMove(user, ["CCCC", "AAAA"]);

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Move 2 notes",
          });

          expectBulkMoveDefaults(dialog);
          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );
        }

        await waitFor(() => {
          expect(moveNotes).toHaveBeenCalledWith({
            ids: [1, THIRD_NOTE_ID],
            position: {
              mode: "end",
              referenceId: undefined,
            },
            sourceCollectionId: 1,
            targetCollectionId: 2,
          });
          expect(currentRoute()).toBe("/catalog/collections/2/view");
        });

        await expect(screen.findByRole("status")).resolves.toHaveTextContent(
          "Moved 2 notes to Other.",
        );
      });
    });

    test("a redirect reopens the table with the default sort", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        // This harness keeps the same NotesTable props across the redirect, so the
        // Reset lands on the collection it is showing.
        localStorage.setItem(
          "noteharbor.notesTableState.1",
          JSON.stringify({
            sortDirection: "desc",
            sortKey: "denomination",
            visibleColumnKeys: [],
          }),
        );
        renderTable();

        {
          const dialog = await openBulkMove(user);
          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );
        }

        await waitFor(() => {
          expect(
            JSON.parse(storedState("noteharbor.notesTableState.1")),
          ).toMatchObject({
            sortDirection: defaultTableState().sortDirection,
            sortKey: defaultTableState().sortKey,
          });
        });
      });
    });

    test("a row menu move of one note sends a list of one", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        {
          const menu = await openRowMenu(user, "BBBB");
          await user.click(
            within(menu).getByRole("menuitem", { name: "Move to…" }),
          );
        }

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Move note",
          });
          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );
        }

        await waitFor(() => {
          expect(moveNotes).toHaveBeenCalledWith({
            ids: [2],
            position: {
              mode: "end",
              referenceId: undefined,
            },
            sourceCollectionId: 1,
            targetCollectionId: 2,
          });
        });
      });
    });

    test("before a note picks that note from the destination", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        {
          const dialog = await openBulkMove(user);
          await chooseBeforePosition(user);
          await pickReferenceNote(user, dialog);
          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );
        }

        await waitFor(() => {
          expect(moveNotes).toHaveBeenCalledWith({
            ids: [1],
            position: {
              mode: "before",
              referenceId: 10,
            },
            sourceCollectionId: 1,
            targetCollectionId: 2,
          });
        });
      });
    });

    test("the Before/After choice cannot be confirmed without a reference note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        {
          const dialog = await openBulkMove(user);
          await chooseBeforePosition(user);
          expectMoveDisabledWithoutReference(dialog);
          await pickReferenceNote(user, dialog);

          expect(
            within(dialog).getByRole("button", { name: "Move" }),
          ).toBeEnabled();
        }
      });
    });

    test("choosing the same collection does nothing and clears the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        {
          const dialog = await openBulkMove(user);
          await chooseSelectOption(user, "Collection", "Test");
          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );
        }

        await waitFor(() => {
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        expectStayedOnTableWithSelectionCleared();
      });
    });

    test("turning the redirect off stays on this table with a toast", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        {
          const dialog = await openBulkMove(user);
          await moveWithoutRedirect(user, dialog);
        }

        await expect(screen.findByRole("status")).resolves.toHaveTextContent(
          "Moved to Other.",
        );
        expect(currentRoute()).toBe("/catalog/collections/1/view");
        expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
        expect(
          screen.queryByRole("region", { name: "Selection actions" }),
        ).not.toBeInTheDocument();
      });
    });
  });
}
