import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

interface SavedTableState {
  readonly sortKey: string;
  readonly sortDirection: string;
  readonly visibleColumnKeys: readonly string[];
}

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
    const ROW_HEIGHT = 43,
      returnValue = {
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

const ENTER_KEY = "{Enter}",
  isSavedTableState = function isSavedTableState(
    value: unknown,
  ): value is SavedTableState {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "sortDirection" in value &&
      typeof value.sortDirection === "string" &&
      "sortKey" in value &&
      typeof value.sortKey === "string" &&
      "visibleColumnKeys" in value &&
      Array.isArray(value.visibleColumnKeys)
    );
  },
  columnsButton = async function columnsButton(): Promise<HTMLElement> {
    return screen.findByRole("button", { name: "Columns" });
  },
  columnCheckbox = function columnCheckbox(name: string): HTMLElement {
    return screen.getByRole("checkbox", { name });
  },
  requireTableRow = function requireTableRow(
    container: LockedHTMLElement,
    selector: string,
    label: string,
  ): Element {
    const row = container.querySelector(selector);

    expect(row).not.toBeNull();

    if (!row) {
      throw new Error(`missing table ${label} row`);
    }

    return row;
  },
  assertColumnsControlIdle = function assertColumnsControlIdle(
    button: LockedHTMLElement,
  ): void {
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveAttribute("aria-expanded", "false");
  },
  assertColumnsPickerContents = async function assertColumnsPickerContents(
    button: LockedHTMLElement,
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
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
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
          name,
        }),
      ).toBeChecked();
    }

    // Permanent columns are not choices at all.
    for (const name of [
      "Catalog #",
      "Front",
      "ACTIONS",
      "Select all visible rows",
    ]) {
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).queryByRole(
          "checkbox",
          { name },
        ),
      ).not.toBeInTheDocument();
    }

    await user.click(domTypeGuards.requireElement(button));

    expect(
      screen.queryByRole("dialog", { name: "Visible columns" }),
    ).not.toBeInTheDocument();
    expect(button).toHaveAttribute("aria-expanded", "false");
  },
  assertPermanentColumnsRendered =
    function assertPermanentColumnsRendered(): void {
      expect(
        screen.getByRole("columnheader", { name: "Catalog #" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("columnheader", { name: "Front" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("columnheader", { name: "ACTIONS" }),
      ).toBeInTheDocument();
    },
  assertPermanentRowControlsRendered =
    function assertPermanentRowControlsRendered(): void {
      expect(
        screen.getByRole("checkbox", { name: "Select all visible rows" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Fr. 2300")).toBeInTheDocument();
    },
  findColumnHeader = async function findColumnHeader(
    name: string | Readonly<RegExp>,
  ): Promise<HTMLElement> {
    return screen.findByRole("columnheader", { name });
  },
  toggleDenominationSort = async function toggleDenominationSort(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Denomination" }));
    await user.click(screen.getByRole("button", { name: "Denomination" }));
  },
  assertResetKeepsColumnChoice = function assertResetKeepsColumnChoice(): void {
    expect(
      screen.queryByRole("columnheader", { name: "Serial" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /^#/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  };

{
  class FakeResizeObserver {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  }

  const { makeCollection, makeNote } = fixturesModule,
    { chooseFilterField } = filterBarModule,
    { getNotes } = apiModule,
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
    tableScreen = function tableScreen(collectionId = 1): JSX.Element {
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
      const raw = localStorage.getItem(
        `noteharbor.notesTableState.${collectionId}`,
      );

      if (raw === null) {
        throw new Error("missing saved table state");
      }

      {
        const parsed: unknown = JSON.parse(raw);
        if (!isSavedTableState(parsed)) {
          throw new TypeError("invalid saved table state");
        }
        return parsed;
      }
    },
    renderTable = function renderTable(): ReturnType<typeof render> {
      return render(tableScreen());
    },
    openPicker = async function openPicker(): Promise<{
      dialog: HTMLElement;
      user: UserEvent;
    }> {
      const user = userEvent.setup();
      await user.click(await columnsButton());
      {
        const dialog = await screen.findByRole("dialog", {
          name: "Visible columns",
        });
        return { dialog, user };
      }
    },
    assertRowCellClasses = function assertRowCellClasses(
      container: LockedHTMLElement,
      keys: readonly string[],
    ): void {
      const cellClassOf = (cell: LockedElement): string | undefined =>
        keys.find((key) => cell.classList.contains(`table-col-${key}`));

      expect(
        [...requireTableRow(container, "thead tr", "header").children]
          .slice(0, keys.length)
          .map((child: LockedElement) => cellClassOf(child)),
      ).toStrictEqual(keys);
      expect(
        [...requireTableRow(container, "tbody tr", "body").children]
          .slice(0, keys.length)
          .map((child: LockedElement) => cellClassOf(child)),
      ).toStrictEqual(keys);
    },
    assertSerialColumnHidden = function assertSerialColumnHidden(): void {
      expect(columnCheckbox("Serial")).not.toBeChecked();
      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
      expect(screen.queryByText("SER-2")).not.toBeInTheDocument();
      expect(screen.getByText("AAAA")).toBeInTheDocument();
    },
    assertSerialColumnShown =
      async function assertSerialColumnShown(): Promise<void> {
        expect(columnCheckbox("Serial")).toBeChecked();
        await expect(
          screen.findByRole("columnheader", { name: "Serial" }),
        ).resolves.toBeInTheDocument();
        expect(screen.getByText("SER-1")).toBeInTheDocument();
      },
    hideColumns = async function hideColumns(
      user: UserEvent,
      names: readonly string[],
    ): Promise<void> {
      for (const name of names) {
        await user.click(columnCheckbox(name));
      }
    },
    verifyColumnLockSequence = async function verifyColumnLockSequence(
      user: UserEvent,
    ): Promise<void> {
      await hideColumns(user, [
        "Denomination",
        "Date",
        "Company",
        "Grade",
        "Serial",
      ]);

      expect(columnCheckbox("Tags")).toBeDisabled();

      await user.click(columnCheckbox("Tags"));

      expect(columnCheckbox("Tags")).toBeChecked();
      await expect(
        screen.findByRole("columnheader", { name: "Tags" }),
      ).resolves.toBeInTheDocument();

      await user.click(columnCheckbox("Denomination"));

      expect(columnCheckbox("Tags")).not.toBeDisabled();
    },
    filterTableBy = async function filterTableBy(
      user: UserEvent,
      fieldName: string,
      query: string,
    ): Promise<void> {
      await chooseFilterField(user, fieldName);
      await user.type(
        screen.getByRole("searchbox", { name: `Filter ${fieldName}` }),
        `${query}${ENTER_KEY}`,
      );
    },
    hideColumnsFromPicker = async function hideColumnsFromPicker(
      user: UserEvent,
      names: readonly string[],
    ): Promise<void> {
      await user.click(await columnsButton());
      const dialog = await screen.findByRole("dialog", {
        name: "Visible columns",
      });

      for (const name of names) {
        await user.click(within(dialog).getByRole("checkbox", { name }));
      }
    },
    openPickerFromButton = async function openPickerFromButton(
      user: UserEvent,
    ): Promise<{ button: HTMLElement; dialog: HTMLElement }> {
      const button = await columnsButton();

      await user.click(button);

      {
        const dialog = await screen.findByRole("dialog", {
          name: "Visible columns",
        });

        return { button, dialog };
      }
    },
    assertCollectionColumnState = function assertCollectionColumnState(
      collectionId: number,
      expected: {
        readonly excluded?: readonly string[];
        readonly included?: readonly string[];
      },
    ): void {
      const savedState = readSavedTableState(collectionId),
        excluded = expected.excluded ?? [],
        included = expected.included ?? [];

      for (const key of excluded) {
        expect(savedState.visibleColumnKeys).not.toContain(key);
      }
      for (const key of included) {
        expect(savedState.visibleColumnKeys).toContain(key);
      }
    },
    waitForCollectionColumnState = async function waitForCollectionColumnState(
      collectionId: number,
      expected: {
        readonly excluded?: readonly string[];
        readonly included?: readonly string[];
      },
    ): Promise<void> {
      await waitFor(() => {
        assertCollectionColumnState(collectionId, expected);
      });
    },
    hideSerialInPickerAndWait = async function hideSerialInPickerAndWait(
      collectionId: number,
    ): Promise<void> {
      const { user } = await openPicker();

      await user.click(columnCheckbox("Serial"));
      await waitForCollectionColumnState(collectionId, {
        excluded: ["serial"],
      });
    },
    assertSavedColumnPayloadShape =
      function assertSavedColumnPayloadShape(): void {
        const savedState = readSavedTableState(1),
          savedKeys = Object.keys(savedState);
        savedKeys.sort(
          (left, right) => Number(left > right) - Number(left < right),
        );

        expect(savedKeys).toStrictEqual([
          "sortDirection",
          "sortKey",
          "visibleColumnKeys",
        ]);
      },
    hideSerialInFirstCollection =
      async function hideSerialInFirstCollection(): Promise<{
        rerender: (ui: LockedReactNode) => void;
        user: UserEvent;
      }> {
        const { rerender } = renderTable();

        await screen.findByText("AAAA");

        {
          const picker = await openPicker(),
            { user } = picker;

          await user.click(columnCheckbox("Serial"));

          return { rerender, user };
        }
      },
    assertSortHeader = async function assertSortHeader(
      name: string | Readonly<RegExp>,
      value: string,
    ): Promise<void> {
      await expect(findColumnHeader(name)).resolves.toHaveAttribute(
        "aria-sort",
        value,
      );
    },
    waitForSavedSort = async function waitForSavedSort(
      collectionId: number,
    ): Promise<void> {
      await waitFor(() => {
        const savedState = readSavedTableState(collectionId);

        expect(savedState.sortKey).toBe("denomination");
        expect(savedState.sortDirection).toBe("desc");
      });
    },
    verifySortPerCollection = async function verifySortPerCollection(
      rerender: ReturnType<typeof renderTable>["rerender"],
      user: UserEvent,
    ): Promise<void> {
      await toggleDenominationSort(user);
      await assertSortHeader("Denomination", "descending");
      await waitForSavedSort(1);
      rerender(tableScreen(2));
      await assertSortHeader(/^#/, "ascending");
      await assertSortHeader("Denomination", "none");
      rerender(tableScreen());
      await assertSortHeader("Denomination", "descending");
    },
    hideSerialAndClosePicker = async function hideSerialAndClosePicker(
      user: UserEvent,
    ): Promise<void> {
      await user.click(columnCheckbox("Serial"));
      await user.keyboard("{Escape}");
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
    ],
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
    registerRemainingColumnTests =
      function registerRemainingColumnTests(): void {
        test("the choice is saved per collection and survives a reload", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const { unmount } = renderTable();

            await screen.findByText("AAAA");

            await hideSerialInPickerAndWait(1);

            assertSavedColumnPayloadShape();

            unmount();
            renderTable();

            await screen.findByText("AAAA");

            expect(
              screen.queryByRole("columnheader", { name: "Serial" }),
            ).not.toBeInTheDocument();
            expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
          });
        });

        test("each collection keeps its own column choice", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const { rerender, user } = await hideSerialInFirstCollection();

            rerender(tableScreen(2));

            await expect(
              screen.findByRole("columnheader", { name: "Serial" }),
            ).resolves.toBeInTheDocument();

            await hideColumnsFromPicker(user, ["Date"]);
            await waitForCollectionColumnState(2, {
              excluded: ["issue_date"],
              included: ["serial"],
            });

            expect(readSavedTableState(1).visibleColumnKeys).not.toContain(
              "serial",
            );

            rerender(tableScreen());

            await waitFor(() => {
              expect(
                screen.queryByRole("columnheader", { name: "Serial" }),
              ).not.toBeInTheDocument();
            });

            expect(
              screen.getByRole("columnheader", { name: "Date" }),
            ).toBeInTheDocument();
          });
        });

        test("sort is saved per collection", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const { rerender } = renderTable();

            await screen.findByText("AAAA");
            {
              const user = userEvent.setup();

              await verifySortPerCollection(rerender, user);
            }
          });
        });

        test("clicking outside or scrolling closes the picker", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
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
            dispatchEvent(new Event("scroll"));
            await waitFor(() => {
              expect(
                screen.queryByRole("dialog", { name: "Visible columns" }),
              ).not.toBeInTheDocument();
            });
          });
        });

        test("escape closes the picker and returns focus to Columns", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            renderTable();

            await screen.findByText("AAAA");
            const user = userEvent.setup(),
              { button, dialog } = await openPickerFromButton(user);

            expect(within(dialog).getAllByRole("checkbox")[0]).toHaveFocus();

            await user.keyboard("{Escape}");

            expect(
              screen.queryByRole("dialog", { name: "Visible columns" }),
            ).not.toBeInTheDocument();
            expect(button).toHaveFocus();
            expect(button).toHaveAttribute("aria-expanded", "false");
          });
        });

        test("reset view leaves the column choice alone", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            renderTable();

            await screen.findByText("AAAA");
            const { user } = await openPicker();

            await hideSerialAndClosePicker(user);

            // Columns are structure, so hiding one is not a view reset on its own.
            expect(
              screen.queryByRole("button", { name: "Reset view" }),
            ).not.toBeInTheDocument();

            await user.click(screen.getByRole("button", { name: "Company" }));
            await user.click(
              await screen.findByRole("button", { name: "Reset view" }),
            );

            assertResetKeepsColumnChoice();
          });
        });
      };

  describe("notes table columns", () => {
    test("every cell carries its column's class, so one CSS rule reaches every column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable();
        await screen.findByText("AAAA");

        assertRowCellClasses(container, [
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
        ]);
      });
    });

    test("the Columns control opens the hideable columns as checkboxes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const button = await columnsButton();

        assertColumnsControlIdle(button);

        {
          const { user, dialog } = await openPicker();

          await assertColumnsPickerContents(button, user, dialog);
        }
      });
    });

    test("unchecking a column hides its header and every cell", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const { user } = await openPicker();

        await user.click(columnCheckbox("Serial"));

        assertSerialColumnHidden();

        await user.click(columnCheckbox("Serial"));

        await assertSerialColumnShown();
      });
    });

    test("the last visible data column cannot be hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const { user } = await openPicker();

        await verifyColumnLockSequence(user);
      });
    });

    test("permanent columns stay rendered when every hideable column is hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const { user } = await openPicker();

        await hideColumns(user, [
          "#",
          "Denomination",
          "Date",
          "Company",
          "Grade",
          "Serial",
        ]);

        assertPermanentColumnsRendered();
        assertPermanentRowControlsRendered();
      });
    });

    test("hiding a filtered column clears its filter and chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        await filterTableBy(user, "Company", "PMG");

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        expect(
          screen.getByRole("button", { name: "Edit Company filter PMG" }),
        ).toBeInTheDocument();

        await hideColumnsFromPicker(user, ["Company"]);

        expect(
          screen.queryByRole("button", { name: /^Edit Company filter/ }),
        ).not.toBeInTheDocument();

        await screen.findByText("BBBB");
      });
    });

    test("hiding the sorted column returns the table to # ascending", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();
        await user.click(screen.getByRole("button", { name: "Company" }));

        expect(screen.getByRole("button", { name: "#" })).toBeInTheDocument();

        await hideColumnsFromPicker(user, ["Company"]);

        {
          const idHeader = screen.getByRole("columnheader", { name: /^#/ });

          expect(idHeader).toHaveAttribute("aria-sort", "ascending");
          expect(idHeader.querySelector(".sort-chevron")).not.toBeNull();
        }
      });
    });

    test("hiding the # column moves the sort to a rendered sortable column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        await hideColumnsFromPicker(user, ["#"]);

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
    });

    registerRemainingColumnTests();
  });
}
