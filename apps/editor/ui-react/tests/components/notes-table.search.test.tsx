import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import apiModule from "../../src/lib/api";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { makeCollection, makeNote } = fixturesModule,
  { chooseFilterField, filterFieldButton } = filterBarModule,
  { getNotes } = apiModule,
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
    vi.mocked(getNotes).mockResolvedValue({ notes: collectionOneNotes });
  };

const note = function note(
    id: number,
    overrides: Partial<DomainTypes.Note> = {},
  ): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      ...overrides,
    });
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  HashProbe = function HashProbe() {
    const location = useLocation();
    return <output data-testid="hash">{location.hash}</output>;
  },
  tableProperties = function tableProperties(
    overrides: Partial<NotesTableProperties> = {},
  ): NotesTableProperties {
    return {
      collection: makeCollection({ id: 1, name: "Test" }),
      collectionId: 1,
      collections: [
        makeCollection({ id: 1, name: "Test" }),
        makeCollection({ id: 2, name: "Second" }),
      ],
      collectionsError: "",
      loadingCollections: false,
      ...overrides,
    };
  },
  renderTable = function renderTable(
    overrides: Partial<NotesTableProperties> = {},
  ) {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <HashProbe />
        <NotesTable {...tableProperties(overrides)} />
      </MemoryRouter>,
    );
  },
  filterInput = function filterInput(label = "Catalog") {
    return screen.getByRole("searchbox", { name: `Filter ${label}` });
  },
  searchAllFields = async function searchAllFields(
    user: ReturnType<typeof userEvent.setup>,
    query: string,
  ) {
    await chooseFilterField(user, "All fields");
    await user.type(filterInput("All fields"), `${query}{Enter}`);
  },
  currentHash = async function currentHash() {
    return screen.getByTestId("hash").textContent;
  },
  renderTableAndFind = async function renderTableAndFind(
    initialText: string,
  ): Promise<ReturnType<typeof userEvent.setup>> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText(initialText);
    return user;
  },
  editAllFieldsFilter = async function editAllFieldsFilter(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
  ) {
    await user.click(
      screen.getByRole("button", { name: "Edit All fields filter 2300" }),
    );

    const editor = screen.getByLabelText("Edit All fields filter");
    await user.clear(editor);
    await user.type(editor, `${value}{Enter}`);
  },
  waitForHashIncludes = async function waitForHashIncludes(snippets: string[]) {
    await waitFor(async () => {
      const hash = await currentHash();

      for (const snippet of snippets) {
        expect(hash).toContain(snippet);
      }
    });
  },
  waitForEmptyHash = async function waitForEmptyHash() {
    await waitFor(async () => {
      await expect(currentHash()).resolves.toBe("");
    });
  },
  renderFilteredFirstCollection = async function renderFilteredFirstCollection(
    user: ReturnType<typeof userEvent.setup>,
  ) {
    const view = render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <HashProbe />
        <NotesTable {...tableProperties()} />
      </MemoryRouter>,
    );

    await screen.findByText("AAAA");
    await searchAllFields(user, "2300");

    await waitFor(() => {
      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
    });

    // Chips are view state only: filtering writes no saved table state.
    expect(localStorage.getItem("noteharbor.notesTableState.1")).toBeNull();

    return view;
  },
  finishCollectionSwitch = async function finishCollectionSwitch(
    view: ReturnType<typeof render>,
  ) {
    view.rerender(
      <MemoryRouter initialEntries={["/catalog/collections/2/view"]}>
        <HashProbe />
        <NotesTable
          {...tableProperties({
            collection: makeCollection({ id: 2, name: "Second" }),
            collectionId: 2,
          })}
        />
      </MemoryRouter>,
    );

    await screen.findByText("DDDD");

    expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(filterFieldButton()).toHaveTextContent("Catalog");
    expect(
      screen.getByText("Showing 1 of 1 note · sorted by # ascending"),
    ).toBeInTheDocument();

    view.unmount();

    await renderTableAndFind("AAAA");

    expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(screen.getByText("BBBB")).toBeInTheDocument();
  },
  openFilteredSlideshowAndNavigate =
    async function openFilteredSlideshowAndNavigate(
      user: ReturnType<typeof userEvent.setup>,
    ) {
      await user.click(requireElement(screen.getByText("AAAA").closest("tr")));

      await waitForHashIncludes(["slideshow/1"]);

      await expect(currentHash()).resolves.toContain("fc=all%3A2300");

      // BBBB (id 2) is filtered out, so Next lands on the next match.
      await user.click(screen.getByRole("button", { name: /^Next note/ }));

      await waitForHashIncludes(["slideshow/3", "fc=all%3A2300"]);

      await user.click(screen.getByRole("button", { name: /^Previous note/ }));

      await waitForHashIncludes(["slideshow/1", "fc=all%3A2300"]);

      await user.click(screen.getByRole("button", { name: "Close slideshow" }));

      await waitForEmptyHash();
    },
  ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  collectionOneNotes = [
    note(1, {
      catalog_number: "Fr. 2300",
      denomination: "AAAA",
      serial: "SER-1",
    }),
    note(2, {
      catalog_number: "Fr. 500",
      denomination: "BBBB",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, {
      catalog_number: "Fr. 2300",
      denomination: "CCCC",
      serial: "SER-3",
    }),
  ],
  registerSearchQueryTests = function registerSearchQueryTests() {
    test("all fields finds the same rows for 2300 and Fr. 2300", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");

        await searchAllFields(user, "2300");

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        expect(screen.getByText("AAAA")).toBeInTheDocument();
        expect(screen.getByText("CCCC")).toBeInTheDocument();

        await editAllFieldsFilter(user, "Fr. 2300");

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        expect(screen.getByText("AAAA")).toBeInTheDocument();
        expect(screen.getByText("CCCC")).toBeInTheDocument();
      });
    });

    test("all fields ANDs the words of one query", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        await screen.findByText("AAAA");
        await searchAllFields(user, "2300 CCCC");

        await waitFor(() => {
          expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
        });

        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        expect(screen.getByText("CCCC")).toBeInTheDocument();
      });
    });

    test("all fields normalises denominations: 1000 finds $1,000", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockResolvedValue({
          notes: [
            note(1, { catalog_number: "Fr. 1", denomination: "$1,000" }),
            note(2, { catalog_number: "Fr. 2", denomination: "$5" }),
          ],
        });
        const user = userEvent.setup();
        renderTable();

        await screen.findByText("$1,000");
        await searchAllFields(user, "1000");

        await waitFor(() => {
          expect(screen.queryByText("$5")).not.toBeInTheDocument();
        });

        expect(screen.getByText("$1,000")).toBeInTheDocument();
      });
    });

    test("catalog scope matches a catalog prefix, not a substring", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");

        // "2300" is inside "Fr. 2300" but the catalog prefix is "fr. 2300".
        await user.type(filterInput("Catalog"), "2300{Enter}");

        await waitFor(() => {
          expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
        });

        await user.click(screen.getByRole("button", { name: "Clear all" }));
        await user.type(filterInput("Catalog"), "Fr. 2300{Enter}");

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        expect(screen.getByText("AAAA")).toBeInTheDocument();
        expect(screen.getByText("CCCC")).toBeInTheDocument();
      });
    });

    test("matched text is marked in the cells", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        await screen.findByText("AAAA");
        await searchAllFields(user, "2300");

        {
          const marks = await screen.findAllByText("2300", {
            selector: "mark",
          });

          expect(marks.length).toBeGreaterThan(0);
        }
      });
    });

    test("the / key focuses the filter field and the dialog says so", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");

        await user.keyboard("?");
        {
          const dialog = await screen.findByRole("dialog", {
              name: "Keyboard shortcuts",
            }),
            row = requireElement(
              within(dialog).getByText("Focus the filter field").closest("li"),
            );

          expect(
            Array.from(row.querySelectorAll("kbd"), (key) => key.textContent),
          ).toStrictEqual(["/"]);
        }

        await user.keyboard("{Escape}");
        await waitFor(() => {
          expect(
            screen.queryByRole("dialog", { name: "Keyboard shortcuts" }),
          ).not.toBeInTheDocument();
        });

        await user.keyboard("/");

        expect(filterInput("Catalog")).toHaveFocus();
      });
    });

    test("escape inside the field lands on the first row without clearing the draft", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");
        {
          const input = filterInput("Catalog");
          await user.type(input, "2300");

          expect(input).toHaveFocus();

          await user.keyboard("{Escape}");

          expect(input).not.toHaveFocus();
          expect(input).toHaveValue("2300");
        }

        expect(document.querySelector("tbody tr.table-row-link")).toHaveFocus();
      });
    });
  },
  registerSearchInteractionTests = function registerSearchInteractionTests() {
    test("the count sentence follows the chips", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();

        await screen.findByText("Showing 3 of 3 notes · sorted by # ascending");

        await searchAllFields(user, "2300");

        await expect(
          screen.findByText("Showing 2 of 3 notes · sorted by # ascending"),
        ).resolves.toBeInTheDocument();
      });
    });

    test("two fields AND together", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");

        await searchAllFields(user, "2300");

        await chooseFilterField(user, "Denomination");
        await user.type(
          await screen.findByRole("searchbox", { name: "Filter Denomination" }),
          "AAAA{Enter}",
        );

        {
          const table = screen.getByRole("table");
          await waitFor(() => {
            expect(within(table).queryByText("CCCC")).not.toBeInTheDocument();
          });

          expect(within(table).getByText("AAAA")).toBeInTheDocument();
          expect(within(table).queryByText("BBBB")).not.toBeInTheDocument();
        }
      });
    });

    test("clear all restores the full collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");

        await searchAllFields(user, "2300");

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        await user.click(screen.getByRole("button", { name: "Clear all" }));

        await screen.findByText("BBBB");

        expect(screen.getByText("AAAA")).toBeInTheDocument();
        expect(screen.getByText("CCCC")).toBeInTheDocument();
        expect(
          screen.getByText("Showing 3 of 3 notes · sorted by # ascending"),
        ).toBeInTheDocument();
      });
    });

    test("no matches says the view is empty and offers the recovery", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");

        await searchAllFields(user, "no-such-note");

        await expect(
          screen.findByText("No notes match the active filters."),
        ).resolves.toBeInTheDocument();
        expect(
          screen.queryByText("No notes in this collection yet."),
        ).not.toBeInTheDocument();

        {
          const emptyCell = requireElement<HTMLElement>(
            screen
              .getByText("No notes match the active filters.")
              .closest(".table-empty-cell"),
          );

          // The message lives in the frame that pins to the visible scrollport, not
          // Directly in the cell that spans the table's off-screen width.
          expect(
            emptyCell.querySelector(":scope > .table-empty-frame"),
          ).not.toBeNull();

          await user.click(
            within(emptyCell).getByRole("button", { name: "Clear filters" }),
          );
        }

        await expect(screen.findByText("AAAA")).resolves.toBeInTheDocument();
      });
    });

    test("an empty collection still says the collection is empty", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockResolvedValue({ notes: [] });
        renderTable();

        const emptyText = await screen.findByText(
            "No notes in this collection yet.",
          ),
          emptyCell = requireElement<HTMLElement>(
            emptyText.closest(".table-empty-cell"),
          );

        expect(
          screen.queryByText("No notes match the active filters."),
        ).not.toBeInTheDocument();
        // Both ways a note can arrive are next to the sentence that says there are
        // None: adding one here, or bringing a list in through Import / Export.
        expect(
          within(emptyCell).getByRole("button", { name: "Add the first note" }),
        ).toBeInTheDocument();
        expect(
          within(emptyCell).getByRole("link", { name: "Import / Export" }),
        ).toHaveAttribute("href", "/catalog/import-export");
      });
    });

    test("switching collections clears the chips and a reload does not restore them", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockImplementation((collectionId) => {
          let notesValue;
          if (collectionId === 1) {
            notesValue = collectionOneNotes;
          } else {
            notesValue = [note(FOURTH_NOTE_ID, { denomination: "DDDD" })];
          }
          return Promise.resolve({
            notes: notesValue,
          });
        });

        const user = userEvent.setup(),
          view = await renderFilteredFirstCollection(user);

        await finishCollectionSwitch(view);
      });
    });

    test("opening a note from a filtered view snapshots the chips and keeps next/previous in the matches", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderTableAndFind("AAAA");

        await searchAllFields(user, "2300");

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        await openFilteredSlideshowAndNavigate(user);

        await expect(
          screen.findByRole("button", {
            name: "Edit All fields filter 2300",
          }),
        ).resolves.toBeInTheDocument();
      });
    });
  };

vi.mock("../../src/lib/api", () => ({
  default: {
    deleteNote: vi.fn(),
    getNotes: vi.fn(),
    reorderNotes: vi.fn(),
  },
}));

vi.mock("../../src/lib/use-virtualizer", () => ({
  default: ({ count }: { count: number }) => ({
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
    scrollToOffset: () => {},
  }),
}));

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("notes table search", () => {
  registerSearchQueryTests();
  registerSearchInteractionTests();
});
