import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule,
  ROW_HEIGHT = 48,
  THIRD_NOTE_ID = 3,
  THIRD_DISPLAY_ORDER = 3,
  note = function note({
    denomination,
    displayOrder,
    id,
    overrides = {},
  }: {
    readonly denomination: string;
    readonly displayOrder: number;
    readonly id: number;
    readonly overrides?: Readonly<Partial<DomainTypes.Note>>;
  }): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: displayOrder,
      id,
      ...overrides,
    });
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.clearAllMocks();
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
    // `display_order` deliberately differs from id, so sorting by `#` can only
    // Pass if the table sorts by display order rather than by id.
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        note({
          denomination: "CCCC",
          displayOrder: THIRD_DISPLAY_ORDER,
          id: 1,
          overrides: {
            catalog_number: "Fr. 3",
            serial: "SER-3",
          },
        }),
        note({
          denomination: "AAAA",
          displayOrder: 1,
          id: 2,
          overrides: { catalog_number: "Fr. 1", serial: "SER-1" },
        }),
        note({
          denomination: "BBBB",
          displayOrder: 2,
          id: THIRD_NOTE_ID,
          overrides: {
            catalog_number: "Fr. 2",
            serial: "SER-2",
          },
        }),
      ],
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
  headerCell = function headerCell(name: string): HTMLElement {
    return screen.getByRole("columnheader", { name });
  },
  rowFor = function rowFor(denomination: string): HTMLTableRowElement {
    return requireElement(
      screen.getByText(denomination).closest<HTMLTableRowElement>("tr"),
    );
  },
  bodyDenominations = function bodyDenominations(
    container: LockedHTMLElement,
  ): readonly (string | undefined)[] {
    return within(requireElement(container.querySelector("tbody")))
      .getAllByRole("row")
      .map(
        (row: LockedHTMLElement) =>
          row.querySelector(".table-col-denomination")?.textContent,
      )
      .filter(Boolean);
  },
  renderLoadedTable = async function renderLoadedTable(): Promise<{
    container: HTMLElement;
    user: UserEvent;
  }> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");

    return { container, user };
  },
  expectSortableHeader = function expectSortableHeader(
    header: LockedHTMLElement,
    isActive: boolean,
  ): void {
    expect(header.querySelector(".sort-chevron")).not.toBeNull();
    expect(
      within(domTypeGuards.requireHTMLElement(header))
        .getByRole("button")
        .classList.contains("sort-button--active"),
    ).toBe(isActive);
  },
  expectRowTranslationAlignment = function expectRowTranslationAlignment(
    denomination: string,
  ): void {
    const row = rowFor(denomination),
      orderCell = within(row).getByText("1");

    expect(orderCell).toHaveClass("align-right");
    expect(within(row).getByText("SER-1")).toHaveClass("align-left");
    expect(requireElement(row.querySelector(".table-thumb-cell"))).toHaveClass(
      "align-center",
    );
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

describe("notes table scanning", () => {
  test("the # header sorts by display order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("AAAA");

      expect(bodyDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
      ]);

      await user.click(screen.getByRole("button", { name: "#" }));

      expect(bodyDenominations(container)).toStrictEqual([
        "CCCC",
        "BBBB",
        "AAAA",
      ]);

      await user.click(screen.getByRole("button", { name: "#" }));

      expect(bodyDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
      ]);
    });
  });

  test("exposes the sort state through aria-sort, not arrow text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user } = await renderLoadedTable();

      expect(headerCell("#")).toHaveAttribute("aria-sort", "ascending");
      expect(headerCell("Denomination")).toHaveAttribute("aria-sort", "none");

      await user.click(screen.getByRole("button", { name: "Denomination" }));

      expect(headerCell("#")).toHaveAttribute("aria-sort", "none");
      expect(headerCell("Denomination")).toHaveAttribute(
        "aria-sort",
        "ascending",
      );

      await user.click(screen.getByRole("button", { name: "Denomination" }));

      expect(headerCell("Denomination")).toHaveAttribute(
        "aria-sort",
        "descending",
      );
    });
  });

  test("keeps arrow glyphs out of the header text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container, user } = await renderLoadedTable();

      await user.click(screen.getByRole("button", { name: "Denomination" }));
      await user.click(screen.getByRole("button", { name: "Denomination" }));

      expect(
        requireElement(container.querySelector("thead")).textContent,
      ).not.toMatch(/[▲▼]/);
    });
  });

  test("keeps the active column accent and a chevron on every sortable header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("AAAA");

      const orderHeader = headerCell("#"),
        denominationHeader = headerCell("Denomination"),
        user = userEvent.setup();

      // Every sortable header carries the decorative chevron; the stylesheet
      // Hides it until hover and holds it at full strength only on the sorted
      // Column, which is also the one wearing the active class.
      expectSortableHeader(orderHeader, true);
      expectSortableHeader(denominationHeader, false);

      await user.click(within(denominationHeader).getByRole("button"));

      expectSortableHeader(denominationHeader, true);
      expectSortableHeader(orderHeader, false);
    });
  });

  test("aligns text left and the display order right", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("AAAA");

      expect(headerCell("#")).toHaveClass("align-right");
      expect(headerCell("Serial")).toHaveClass("align-left");
      expect(headerCell("Front")).toHaveClass("align-center");

      expectRowTranslationAlignment("AAAA");

      // Every body cell is aligned through the same model metadata.
      for (const cell of container.querySelectorAll(
        ":scope tbody .table-row-link td",
      )) {
        expect(cell.className).toMatch(/\balign-(?:left|right|center)\b/);
      }
    });
  });
});
