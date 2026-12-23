import { type Mock, describe, expect, test, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { chooseFilterField, filterFieldButton } = filterBarModule,
  { makeCollection, makeNote } = fixturesModule,
  { getNotes, reorderNotes } = apiModule,
  THIRD_NOTE_ID = 3,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      ...overrides,
    });
  },
  collectionNotes = [
    note(1, {
      catalog_number: "Fr. 2300",
      denomination: "AAAA",
      grade: "65",
      grading_company: "PMG",
      issue_date: "1928",
      serial: "SER-1",
    }),
    note(2, {
      catalog_number: "Fr. 500",
      denomination: "BBBB",
      grade: "64",
      grading_company: "PCGS",
      issue_date: "1934",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, {
      catalog_number: "Fr. 2301",
      denomination: "CCCC",
      grade: "66",
      grading_company: "PMG",
      issue_date: "1935",
      serial: "SER-3",
    }),
  ],
  ENTER_KEY = "{Enter}",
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
    vi.mocked(getNotes).mockResolvedValue({ notes: collectionNotes });
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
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
  resetViewButton = function resetViewButton(): HTMLElement | null {
    return screen.queryByRole("button", { name: "Reset view" });
  },
  hideSerialColumn = async function hideSerialColumn(
    user: UserEvent,
  ): Promise<void> {
    await user.click(await screen.findByRole("button", { name: "Columns" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Visible columns",
    });
    await user.click(within(dialog).getByRole("checkbox", { name: "Serial" }));
    await user.keyboard("{Escape}");
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): {
    effectAllowed: string;
    getData: Mock<() => string>;
    setData: Mock;
    setDragImage: Mock;
  } {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn(),
      setDragImage: vi.fn(),
    };
  },
  rowFor = function rowFor(
    container: LockedHTMLElement,
    denomination: string,
  ): HTMLElement {
    const row = [
      ...container.querySelectorAll<HTMLElement>(
        ":scope tbody tr.table-row-link",
      ),
    ].find((candidate: LockedHTMLElement) =>
      candidate.textContent.includes(denomination),
    );

    if (!row) {
      throw new Error(`missing table row: ${denomination}`);
    }

    return row;
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (!element) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  expectDisabledDragHandles = function expectDisabledDragHandles(
    container: LockedHTMLElement,
  ): void {
    const handles = container.querySelectorAll(".drag-handle");

    expect(handles).toHaveLength(collectionNotes.length);

    for (const grip of handles) {
      expect(grip).toHaveAttribute("draggable", "false");
    }
  },
  ROW_HEIGHT = 43,
  SHORTCUT_COLUMN_COUNT = 3,
  filterTableBy = async function filterTableBy(
    user: UserEvent,
    fieldName: string,
    query: string,
  ): Promise<void> {
    await chooseFilterField(user, fieldName);
    await user.type(
      await screen.findByRole("searchbox", { name: `Filter ${fieldName}` }),
      `${query}${ENTER_KEY}`,
    );
  },
  assertLegacyToolbarCopyGone = function assertLegacyToolbarCopyGone(): void {
    expect(
      screen.queryByText(/Drag rows from the handle/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Reordering is available only in the default/),
    ).not.toBeInTheDocument();
  },
  assertFooterSummaryChrome = function assertFooterSummaryChrome(
    container: LockedHTMLElement,
  ): void {
    const summary = screen.getByText(/^Showing /),
      shell = requireElement(
        container.querySelector<HTMLElement>(".table-shell"),
        "table shell",
      );

    expect(summary).toHaveTextContent(
      "Showing 3 of 3 notes · sorted by # ascending",
    );
    expect(summary).toHaveClass("table-footer-summary");
    expect(summary.closest(".table-footer-hint")).not.toBeNull();
    expect(shell.contains(summary)).toBe(false);
    expect(container.querySelector(".table-rail-status")).toBeNull();
  },
  assertFooterSummaryOutsideRail = function assertFooterSummaryOutsideRail(
    container: LockedHTMLElement,
  ): void {
    const summary = screen.getByText(/^Showing /),
      shell = requireElement(
        container.querySelector<HTMLElement>(".table-shell"),
        "table shell",
      ),
      hint = screen.getByText(
        /Drag the handle or press Alt\+Up\/Down to reorder/,
      );

    expect(
      requireElement(
        container.querySelector(".table-rail"),
        "table rail",
      ).contains(summary),
    ).toBe(false);
    expect(shell.contains(hint)).toBe(false);
  },
  assertResetViewPlacement = function assertResetViewPlacement(
    reset: LockedHTMLElement,
    columns: LockedHTMLElement,
  ): void {
    expect(
      reset.compareDocumentPosition(domTypeGuards.requireNode(columns)) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
    // It pairs with Columns' icon rather than reading as plain text, and the
    // Tooltip states what it leaves alone.
    expect(reset.querySelector("svg")).not.toBeNull();
    expect(reset).toHaveAttribute(
      "title",
      "Clears filters, sort and selection — keeps your columns",
    );
  },
  assertShortcutDialogContent = function assertShortcutDialogContent(
    dialog: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        "Focus the filter field",
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getAllByText(
        /Move focus between rows/,
      ).length,
    ).toBeGreaterThan(0);
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        /Pan the columns to reveal/,
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        /Move the focused row \(or selected run\)/,
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getAllByText(
        "Toggle this help",
      ).length,
    ).toBeGreaterThan(0);
  },
  assertShortcutDialogColumns = function assertShortcutDialogColumns(
    dialog: LockedHTMLElement,
  ): void {
    // The long Table and Showcase groups each hold a column of their own,
    // Instead of stacking every section on one side.
    const columns = dialog.querySelectorAll(".shortcuts-column");

    expect(columns).toHaveLength(SHORTCUT_COLUMN_COUNT);
    expect(columns[0]).toHaveTextContent("Table");
    expect(columns[1]).toHaveTextContent("Slideshow");
    expect(columns[2]).toHaveTextContent("Showcase");
  },
  chooseResetViewState = async function chooseResetViewState(
    user: UserEvent,
  ): Promise<void> {
    await filterTableBy(user, "Company", "PMG");
    await user.click(screen.getByRole("button", { name: "Denomination" }));
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
    await hideSerialColumn(user);
  },
  assertResetViewResult = function assertResetViewResult(): void {
    expect(
      screen.getByRole("searchbox", { name: "Filter Catalog" }),
    ).toHaveValue("");
    expect(filterFieldButton()).toHaveTextContent("Catalog");
    expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Denomination" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Select AAAA" }),
    ).not.toBeChecked();
  },
  assertResetViewKeepsColumns = function assertResetViewKeepsColumns(): void {
    expect(
      screen.queryByRole("region", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
    // Columns are structure, not view state: Reset view leaves them alone.
    expect(
      screen.queryByRole("columnheader", { name: "Serial" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
    expect(resetViewButton()).not.toBeInTheDocument();
  },
  dragRowToRow = function dragRowToRow(
    handle: LockedHTMLElement,
    targetRow: LockedHTMLElement,
  ): void {
    const dataTransfer = makeDataTransfer();

    act(() => {
      handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      targetRow.dispatchEvent(
        dragEvent("dragover", { clientY: 400, dataTransfer }),
      );
    });
    act(() => {
      targetRow.dispatchEvent(
        dragEvent("drop", { clientY: 400, dataTransfer }),
      );
    });
  },
  deferReorderSave = function deferReorderSave() {
    const pending: { resolve?: (payload: ApiTypes.NotesPayload) => void } = {};
    vi.mocked(reorderNotes).mockImplementation(async () => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        pending.resolve = resolve;
      });
      return returnValue;
    });

    return (payload: ApiTypes.NotesPayload): void => {
      if (!pending.resolve) {
        throw new Error("reorder save never started");
      }

      pending.resolve(payload);
    };
  },
  deferNotesLoad = function deferNotesLoad() {
    const pending: { resolve?: (payload: ApiTypes.NotesPayload) => void } = {};
    vi.mocked(getNotes).mockImplementation(async () => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        pending.resolve = resolve;
      });
      return returnValue;
    });

    return (payload: ApiTypes.NotesPayload): void => {
      if (!pending.resolve) {
        throw new Error("notes load never started");
      }

      pending.resolve(payload);
    };
  },
  assertLoadingTableChrome = function assertLoadingTableChrome(
    card: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(card)).getByRole("status"),
    ).toHaveTextContent("Loading notes…");
    expect(card.querySelector(".table-rail")).toBeNull();

    const panelHeading = requireElement(
      document.querySelector<HTMLElement>(".panel-heading"),
      "panel heading",
    );

    expect(
      within(panelHeading).getByRole("heading", {
        name: "Test",
      }),
    ).toBeInTheDocument();
    expect(document.querySelector(".table-search")).toBeNull();
    expect(document.querySelector(".table-rail-actions")).toBeNull();
  },
  assertLoadingTableFooterHidden =
    function assertLoadingTableFooterHidden(): void {
      expect(document.querySelector(".table-footer-hint")).toBeNull();
    },
  registerRemainingChromeTests = function registerRemainingChromeTests(): void {
    test("the shortcuts dialog still lists the full set", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();
        await user.keyboard("?");

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Keyboard shortcuts",
          });

          assertShortcutDialogContent(dialog);
          assertShortcutDialogColumns(dialog);
        }
      });
    });

    test("reset view stays hidden on a default view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");

        expect(resetViewButton()).not.toBeInTheDocument();
      });
    });

    test.each([
      [
        "a committed chip",
        async (user: UserEvent): Promise<void> => {
          await chooseFilterField(user, "Denomination");
          await user.type(
            screen.getByRole("searchbox", { name: "Filter Denomination" }),
            "AAAA{Enter}",
          );
        },
      ],
      [
        "two chips",
        async (user: UserEvent): Promise<void> => {
          await chooseFilterField(user, "Company");
          await user.type(
            screen.getByRole("searchbox", { name: "Filter Company" }),
            "PMG{Enter}",
          );
          await chooseFilterField(user, "Serial");
          await user.type(
            screen.getByRole("searchbox", { name: "Filter Serial" }),
            "SER-1{Enter}",
          );
        },
      ],
      [
        "a non-default sort",
        async (user: UserEvent): Promise<void> => {
          await user.click(
            screen.getByRole("button", { name: "Denomination" }),
          );
        },
      ],
      [
        "a selection",
        async (user: UserEvent): Promise<void> => {
          await user.click(
            screen.getByRole("checkbox", { name: "Select AAAA" }),
          );
        },
      ],
    ])("reset view appears after %s", async (_label, change) => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        expect(resetViewButton()).not.toBeInTheDocument();

        await change(user);

        await expect(
          screen.findByRole("button", { name: "Reset view" }),
        ).resolves.toBeInTheDocument();
      });
    });

    test("reset view clears the query, filters, sort and selection but keeps the columns", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        await chooseResetViewState(user);

        expect(
          screen.queryByRole("columnheader", { name: "Serial" }),
        ).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Reset view" }));

        assertResetViewResult();
        assertResetViewKeepsColumns();
      });
    });

    test("the footer surfaces the manual-order save while reordering", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const resolveSave = deferReorderSave(),
          { container } = renderTable(),
          handle = await screen.findByLabelText("Reorder AAAA"),
          targetRow = rowFor(container, "CCCC");

        dragRowToRow(handle, targetRow);

        await expect(
          screen.findByText("Saving manual order..."),
        ).resolves.toBeInTheDocument();

        // The rail stays painted for the length of the save: the grips are still
        // On screen, they have only stopped accepting a drop. Unmounting them here
        // Would blank the reorder rail on every reorder.
        expectDisabledDragHandles(container);

        act(() => {
          resolveSave({ notes: collectionNotes });
        });

        await waitFor(() => {
          expect(
            screen.queryByText("Saving manual order..."),
          ).not.toBeInTheDocument();
        });

        expect(
          screen.getByText(/Drag the handle or press Alt\+Up\/Down to reorder/),
        ).toBeInTheDocument();
      });
    });

    test("the card holds its footprint while the notes load", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const resolveNotes = deferNotesLoad();
        renderTable();

        // The table's own shape is on screen from the first frame: the card holds
        // The loading body, the heading above it names the collection, and the
        // Controls that need rows stay off.
        {
          const card = requireElement(
            document.querySelector<HTMLElement>(".table-shell.table-loading"),
            "loading table shell",
          );

          assertLoadingTableChrome(card);
          assertLoadingTableFooterHidden();

          act(() => {
            resolveNotes({ notes: collectionNotes });
          });

          await expect(screen.findByText("AAAA")).resolves.toBeInTheDocument();
          expect(document.querySelector(".table-loading")).toBeNull();
          expect(document.querySelector(".table-shell")).not.toBeNull();
        }
      });
    });

    test("an empty field reads as the same muted dash everywhere in the row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockResolvedValue({
          notes: [note(1, { denomination: "AAAA", serial: "", tags: [] })],
        });
        const { container } = renderTable();

        await screen.findByText("AAAA");

        {
          const row = rowFor(container, "AAAA");

          // Serial, grade and tags are all absent on this note, and all three read
          // The same way instead of leaving a hole beside a dash.
          for (const key of ["serial", "grade", "tags"]) {
            const cell = row.querySelector(`td.table-col-${key}`);

            expect(cell).toHaveTextContent("-");
            expect(cell?.querySelector(".muted")).not.toBeNull();
          }
        }
      });
    });
  };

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

describe("notes table chrome", () => {
  test("moves the reorder and shortcut instructions from the toolbar to the table foot", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");

      // The old toolbar sentence is gone.
      assertLegacyToolbarCopyGone();

      // The hint is a list of segments sharing one band: each instruction keeps
      // Its own node so a narrow window can stack them without clipping.
      const hint = screen.getByText(
          /Drag the handle or press Alt\+Up\/Down to reorder/,
        ),
        keys = requireElement(
          hint.closest<HTMLElement>(".table-footer-keys"),
          "footer keys",
        );

      expect(hint).toHaveTextContent(
        "Drag the handle or press Alt+Up/Down to reorder",
      );

      // The footer names all three key groups: the row keys, the pan pair and
      // The shortcuts key.
      expect(keys).toHaveTextContent("to browse");
      expect(keys).toHaveTextContent("shortcuts");
      expect(within(keys).getByText("?")).toBeInTheDocument();
    });
  });

  describe("footer summary and blockers", () => {
    test("the footer stops offering the arrow keys when nothing matched", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await filterTableBy(user, "All fields", "zzzz");

        await screen.findByText("No notes match the active filters.");

        {
          const keys = requireElement(
            container.querySelector<HTMLElement>(".table-footer-keys"),
            "footer keys",
          );

          // No rows means no arrow targets, so the hint keeps the one key that can
          // Still do something.
          expect(keys.textContent).not.toContain("to browse");
          expect(keys.textContent).toContain("shortcuts");
          expect(within(keys).getByText("?")).toBeInTheDocument();
        }
      });
    });

    test("the footer carries the view summary and the keys", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable();

        await screen.findByText("AAAA");

        // The sentence is the visible line again, in the band below the card, with
        // The keys on the right; the rail carries the controls only.
        assertFooterSummaryChrome(container);
        assertFooterSummaryOutsideRail(container);
      });
    });

    test("the footer summary follows the filter and the sort", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        await chooseFilterField(user, "Denomination");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "AAAA{Enter}",
        );

        await expect(
          screen.findByText("Showing 1 of 3 notes · sorted by # ascending"),
        ).resolves.toBeVisible();

        await user.click(screen.getByRole("button", { name: "Company" }));
        await screen.findByText(
          "Showing 1 of 3 notes · sorted by Company ascending",
        );
      });
    });

    // A filtered or re-sorted view has no manual order to show, so the grips are
    // Gone. The footer must say what is in the way instead of pointing at
    // Handles that are not on screen.
    test("the footer names the blocker when the grips are hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        await chooseFilterField(user, "Denomination");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "AAAA{Enter}",
        );

        await expect(
          screen.findByText(/Clear filters to reorder/),
        ).resolves.toBeInTheDocument();
        expect(
          screen.queryByText(
            /Drag the handle or press Alt\+Up\/Down to reorder/,
          ),
        ).not.toBeInTheDocument();
        expect(screen.queryByLabelText("Reorder AAAA")).not.toBeInTheDocument();
      });
    });
  });

  // Reset sits to the left of Columns so the pair grows leftwards: Columns
  // Keeps the card's right edge, and no empty slot has to hold a space for a
  // Control that may not exist.
  test("reset view sits before Columns in the rail", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await filterTableBy(user, "Denomination", "AAAA");

      {
        const reset = await screen.findByRole("button", { name: "Reset view" }),
          columns = screen.getByRole("button", { name: "Columns" });

        assertResetViewPlacement(reset, columns);
      }
    });
  });

  // A filtered view with nothing left has no reorder to point at, so the
  // Footer must drop the blocker instead of instructing a no-op.
  test("the footer drops the reorder blocker when no row is left", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await chooseFilterField(user, "Denomination");
      await user.type(
        screen.getByRole("searchbox", { name: "Filter Denomination" }),
        "ZZZZ{Enter}",
      );

      await screen.findByText("No notes match the active filters.");

      expect(
        screen.queryByText(/Clear filters to reorder/),
      ).not.toBeInTheDocument();

      // The table stretches to centre the message only once both the urgent and
      // Deferred row lists are empty, so stale deferred rows are never stretched.
      await waitFor(() => {
        expect(document.querySelector(".table-scroll-content")).toHaveClass(
          "is-empty-view",
        );
      });
    });
  });

  test("the footer names the sort when the grips are hidden", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "Company" }));

      await expect(
        screen.findByText(/Sort by # ascending to reorder/),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByText(/Drag the handle or press Alt\+Up\/Down to reorder/),
      ).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Reorder AAAA")).not.toBeInTheDocument();
    });
  });

  registerRemainingChromeTests();
});
