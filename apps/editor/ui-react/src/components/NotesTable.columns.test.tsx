import { beforeEach, describe, expect, test, vi } from "vitest";
import { makeCollection, makeNote } from "../test/fixtures";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Note } from "../types/domain";
import { NotesTable } from "./NotesTable";
import { chooseFilterField } from "../test/filterBar";
import userEvent from "@testing-library/user-event";

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  reorderNotes: vi.fn(),
}));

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
    scrollToOffset: () => {},
  }),
}));

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 }));

import { getNotes } from "../lib/api";

{
  class FakeResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  let note = function note(id: number, overrides: Partial<Note> = {}): Note {
      return makeNote({
        denomination: `NOTE-${id}`,
        display_order: id,
        id,
        ...overrides,
      });
    },
    tableScreen = function tableScreen(collectionId = 1) {
      return (
        <MemoryRouter
          initialEntries={[`/catalog/collections/${collectionId}/view`]}
        >
          <NotesTable
            collection={makeCollection({ id: collectionId, name: "Test" })}
            collectionId={collectionId}
            collections={[
              makeCollection({ id: 1, name: "Test" }),
              makeCollection({ id: 2, name: "Second" }),
            ]}
            collectionsError=""
            loadingCollections={false}
          />
        </MemoryRouter>
      );
    },
    readSavedTableState = function readSavedTableState(
      collectionId: number,
    ): SavedTableState {
      const raw = window.localStorage.getItem(
        `noteharbor.notesTableState.${collectionId}`,
      );

      if (raw == undefined) {
        throw new Error("missing saved table state");
      }

      return JSON.parse(raw) as SavedTableState;
    },
    renderTable = function renderTable(collectionId = 1) {
      return render(tableScreen(collectionId));
    },
    columnsButton = function columnsButton() {
      return screen.findByRole("button", { name: "Columns" });
    },
    openPicker = async function openPicker() {
      const user = userEvent.setup();
      await user.click(await columnsButton());
      {
        const dialog = await screen.findByRole("dialog", {
          name: "Visible columns",
        });
        return { dialog, user };
      }
    },
    columnCheckbox = function columnCheckbox(name: string) {
      return screen.getByRole("checkbox", { name });
    };

  const collectionNotes = [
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
  ];

  interface SavedTableState {
    sortKey: string;
    sortDirection: string;
    visibleColumnKeys: string[];
  }

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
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
  });

  describe("NotesTable columns", () => {
    test("every cell carries its column's class, so one CSS rule reaches every column", async () => {
      expect.hasAssertions();

      const { container } = renderTable();
      await screen.findByText("AAAA");

      {
        const keys = [
          "reorder",
          "selection",
          "id",
          "thumbnail",
          "catalog_number",
          "denomination",
          "issue_date",
          "grading_company",
          "grade",
          "serial",
          "tags",
          "actions",
        ];
        {
          const classOf = (cell: Element) =>
            keys.find((key) => cell.classList.contains(`table-col-${key}`));

          {
            const headerRow = container.querySelector("thead tr");

            expect(headerRow).not.toBeNull();

            if (!headerRow) {
              throw new Error("missing table header row");
            }

            expect(
              [...headerRow.children].slice(0, keys.length).map(classOf),
            ).toEqual(keys);
          }

          {
            const bodyRow = container.querySelector("tbody tr");

            expect(bodyRow).not.toBeNull();

            if (!bodyRow) {
              throw new Error("missing table body row");
            }

            expect(
              [...bodyRow.children].slice(0, keys.length).map(classOf),
            ).toEqual(keys);
          }
        }
      }
    });

    test("the Columns control opens the hideable columns as checkboxes", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const button = await columnsButton();

      expect(button).toHaveAttribute("aria-haspopup", "dialog");
      expect(button).toHaveAttribute("aria-expanded", "false");

      {
        const { user, dialog } = await openPicker();

        expect(button).toHaveAttribute("aria-expanded", "true");

        for (const name of [
          "#",
          "Denomination",
          "Date",
          "Company",
          "Grade",
          "Serial",
          "Tags",
        ]) {
          expect(within(dialog).getByRole("checkbox", { name })).toBeChecked();
        }

        // Permanent columns are not choices at all.
        for (const name of [
          "Catalog #",
          "Front",
          "ACTIONS",
          "Select all visible rows",
        ]) {
          expect(
            within(dialog).queryByRole("checkbox", { name }),
          ).not.toBeInTheDocument();
        }

        await user.click(button);
      }

      expect(
        screen.queryByRole("dialog", { name: "Visible columns" }),
      ).not.toBeInTheDocument();
      expect(button).toHaveAttribute("aria-expanded", "false");
    });

    test("unchecking a column hides its header and every cell", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      await user.click(columnCheckbox("Serial"));

      expect(columnCheckbox("Serial")).not.toBeChecked();
      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
      expect(screen.queryByText("SER-2")).not.toBeInTheDocument();
      expect(screen.getByText("AAAA")).toBeInTheDocument();

      await user.click(columnCheckbox("Serial"));

      expect(columnCheckbox("Serial")).toBeChecked();
      expect(
        await screen.findByRole("columnheader", { name: "Serial" }),
      ).toBeInTheDocument();
      expect(screen.getByText("SER-1")).toBeInTheDocument();
    });

    test("the last visible data column cannot be hidden", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      for (const name of [
        "Denomination",
        "Date",
        "Company",
        "Grade",
        "Serial",
      ]) {
        await user.click(columnCheckbox(name));
      }

      expect(columnCheckbox("Tags")).toBeDisabled();

      await user.click(columnCheckbox("Tags"));

      expect(columnCheckbox("Tags")).toBeChecked();
      expect(
        screen.getByRole("columnheader", { name: "Tags" }),
      ).toBeInTheDocument();

      await user.click(columnCheckbox("Denomination"));

      expect(columnCheckbox("Tags")).not.toBeDisabled();
    });

    test("permanent columns stay rendered when every hideable column is hidden", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      for (const name of [
        "#",
        "Denomination",
        "Date",
        "Company",
        "Grade",
        "Serial",
      ]) {
        await user.click(columnCheckbox(name));
      }

      expect(
        screen.getByRole("columnheader", { name: "Catalog #" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("columnheader", { name: "Front" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("columnheader", { name: "ACTIONS" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("checkbox", { name: "Select all visible rows" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Fr. 2300")).toBeInTheDocument();
    });

    test("hiding a filtered column clears its filter and chip", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();
      await chooseFilterField(user, "Company");
      await user.type(
        screen.getByRole("searchbox", { name: "Filter Company" }),
        "PMG{Enter}",
      );

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(
        screen.getByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeInTheDocument();

      await user.click(await columnsButton());
      {
        const dialog = await screen.findByRole("dialog", {
          name: "Visible columns",
        });
        await user.click(
          within(dialog).getByRole("checkbox", { name: "Company" }),
        );
      }

      expect(
        screen.queryByRole("button", { name: /^Edit Company filter/ }),
      ).not.toBeInTheDocument();

      await screen.findByText("BBBB");
    });

    test("hiding the sorted column returns the table to # ascending", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Company" }));

      expect(screen.getByRole("button", { name: "#" })).toBeInTheDocument();

      await user.click(await columnsButton());
      {
        const dialog = await screen.findByRole("dialog", {
          name: "Visible columns",
        });
        await user.click(
          within(dialog).getByRole("checkbox", { name: "Company" }),
        );
      }

      {
        const idHeader = screen.getByRole("columnheader", { name: /^#/ });

        expect(idHeader).toHaveAttribute("aria-sort", "ascending");
        expect(idHeader.querySelector(".sort-chevron")).not.toBeNull();
      }
    });

    test("hiding the # column moves the sort to a rendered sortable column", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await user.click(await columnsButton());
      {
        const dialog = await screen.findByRole("dialog", {
          name: "Visible columns",
        });
        await user.click(within(dialog).getByRole("checkbox", { name: "#" }));
      }

      expect(
        screen.queryByRole("columnheader", { name: /^#/ }),
      ).not.toBeInTheDocument();

      // The old sort key is no longer rendered, so the table falls back to the
      // First visible sortable column instead of sorting by a hidden one.
      {
        const catalogHeader = screen.getByRole("columnheader", {
          name: "Catalog #",
        });

        expect(catalogHeader).toHaveAttribute("aria-sort", "ascending");
        expect(catalogHeader.querySelector(".sort-chevron")).not.toBeNull();
      }
    });

    test("the choice is saved per collection and survives a reload", async () => {
      expect.hasAssertions();

      const { unmount } = renderTable(1);

      await screen.findByText("AAAA");
      {
        const { user } = await openPicker();
        await user.click(columnCheckbox("Serial"));
      }

      await waitFor(() => {
        const savedState = readSavedTableState(1);

        expect(savedState.visibleColumnKeys).not.toContain("serial");
      });

      // Sort and columns share one per-collection payload; nothing else joins it.
      {
        const savedState = readSavedTableState(1);

        expect(Object.keys(savedState).sort()).toEqual([
          "sortDirection",
          "sortKey",
          "visibleColumnKeys",
        ]);
      }

      unmount();
      renderTable(1);

      await screen.findByText("AAAA");

      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
    });

    test("each collection keeps its own column choice", async () => {
      expect.hasAssertions();

      const { rerender } = renderTable(1);

      await screen.findByText("AAAA");
      {
        const { user } = await openPicker();
        await user.click(columnCheckbox("Serial"));

        rerender(tableScreen(2));

        expect(
          await screen.findByRole("columnheader", { name: "Serial" }),
        ).toBeInTheDocument();

        await user.click(await columnsButton());
        await screen.findByRole("dialog", { name: "Visible columns" });
        await user.click(columnCheckbox("Date"));
      }
      await waitFor(() => {
        const savedState = readSavedTableState(2);

        expect(savedState.visibleColumnKeys).not.toContain("issue_date");
        expect(savedState.visibleColumnKeys).toContain("serial");
      });

      expect(readSavedTableState(1).visibleColumnKeys).not.toContain("serial");

      rerender(tableScreen(1));

      await waitFor(() => {
        expect(
          screen.queryByRole("columnheader", { name: "Serial" }),
        ).not.toBeInTheDocument();
      });

      expect(
        screen.getByRole("columnheader", { name: "Date" }),
      ).toBeInTheDocument();
    });

    test("sort is saved per collection", async () => {
      expect.hasAssertions();

      const { rerender } = renderTable(1);

      await screen.findByText("AAAA");
      {
        const user = userEvent.setup();
        {
          const header = (name: string | RegExp) =>
            screen.findByRole("columnheader", { name });

          await user.click(
            screen.getByRole("button", { name: "Denomination" }),
          );
          await user.click(
            screen.getByRole("button", { name: "Denomination" }),
          );

          expect(await header("Denomination")).toHaveAttribute(
            "aria-sort",
            "descending",
          );

          await waitFor(() => {
            const savedState = readSavedTableState(1);

            expect(savedState.sortKey).toBe("denomination");
            expect(savedState.sortDirection).toBe("desc");
          });

          rerender(tableScreen(2));

          expect(await header(/^#/)).toHaveAttribute("aria-sort", "ascending");
          expect(await header("Denomination")).toHaveAttribute(
            "aria-sort",
            "none",
          );

          rerender(tableScreen(1));

          expect(await header("Denomination")).toHaveAttribute(
            "aria-sort",
            "descending",
          );
        }
      }
    });

    test("clicking outside or scrolling closes the picker", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      expect(
        screen.getByRole("dialog", { name: "Visible columns" }),
      ).toBeInTheDocument();

      await user.click(document.body);

      expect(
        screen.queryByRole("dialog", { name: "Visible columns" }),
      ).not.toBeInTheDocument();

      await openPicker();
      window.dispatchEvent(new Event("scroll"));
      await waitFor(() => {
        expect(
          screen.queryByRole("dialog", { name: "Visible columns" }),
        ).not.toBeInTheDocument();
      });
    });

    test("Escape closes the picker and returns focus to Columns", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();
      {
        const button = await columnsButton();
        await user.click(button);
        {
          const dialog = await screen.findByRole("dialog", {
            name: "Visible columns",
          });

          expect(within(dialog).getAllByRole("checkbox")[0]).toHaveFocus();
        }
        await user.keyboard("{Escape}");

        expect(
          screen.queryByRole("dialog", { name: "Visible columns" }),
        ).not.toBeInTheDocument();
        expect(button).toHaveFocus();
        expect(button).toHaveAttribute("aria-expanded", "false");
      }
    });

    test("Reset view leaves the column choice alone", async () => {
      expect.hasAssertions();

      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();
      await user.click(columnCheckbox("Serial"));
      await user.keyboard("{Escape}");

      // Columns are structure, so hiding one is not a view reset on its own.
      expect(
        screen.queryByRole("button", { name: "Reset view" }),
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Company" }));
      {
        const reset = await screen.findByRole("button", {
          name: "Reset view",
        });
        await user.click(reset);
      }

      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: /^#/ })).toHaveAttribute(
        "aria-sort",
        "ascending",
      );
    });
  });
}
