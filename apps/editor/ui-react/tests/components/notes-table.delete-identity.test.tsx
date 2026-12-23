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

var { makeCollection, makeImage, makeNote } = fixturesModule,
  { deleteNote, getNotes, getTags } = apiModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => {
        collections: { id: number; is_default: number; name: string }[];
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; is_default: number; name: string }[];
        } => {
          const returnValue = {
            collections: [{ id: 1, is_default: 1, name: "Test" }],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  SELECTED_NOTE_COUNT = 3,
  // Three notes that all answer to "1 Leu" — the shape a real collection has,
  // And the reason a denomination is not an identity.
  note = function note({
    catalog,
    grade,
    id,
    images = [],
    serial,
  }: {
    readonly catalog: string;
    readonly grade: string;
    readonly id: number;
    readonly images?: readonly DomainTypes.ImageRecord[];
    readonly serial: string;
  }): DomainTypes.Note {
    return makeNote({
      catalog_number: catalog,
      denomination: "1 Leu",
      display_order: id,
      grade,
      grading_company: "PMG",
      id,
      images,
      issue_date: "03/12/1915",
      serial,
    });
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
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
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
  openDeleteFor = async function openDeleteFor(
    user: UserEvent,
    catalog: string,
  ): Promise<HTMLElement> {
    const row = requireElement(
      screen.getByText(catalog).closest("tr"),
      `row for ${catalog}`,
    );
    await user.click(within(row).getByRole("button", { name: /Actions for/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    return screen.findByRole("dialog");
  },
  selectAllRows = async function selectAllRows(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    const rowChecks = [
      ...container.querySelectorAll(':scope tbody input[type="checkbox"]'),
    ];

    for (const check of rowChecks) {
      await user.click(check);
    }
  },
  expectBulkDeleteNotStarted = function expectBulkDeleteNotStarted(
    container: LockedHTMLElement,
  ): void {
    const bulkDelete = container.querySelector(".table-bulk-bar-delete");

    expect(bulkDelete).toBeEnabled();
    expect(bulkDelete).toHaveTextContent("Delete");
    expect(screen.queryByRole("button", { name: "Working..." })).toBeNull();
  },
  expectBulkDeleteListedNotes = function expectBulkDeleteListedNotes(
    dialog: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        "Delete 3 selected notes?",
      ),
    ).toBeInTheDocument();

    // The bar's pill reports progress only once the work starts, so an
    // Unanswered confirmation must not read as if the delete already ran.
    const listed = [...dialog.querySelectorAll("li")].map(
      (item: LockedElement) => item.textContent,
    );

    expect(listed).toHaveLength(SELECTED_NOTE_COUNT);
    expect(listed[0]).toContain("M1");
    expect(listed[1]).toContain("M2");
    expect(listed[2]).toContain("M3");
  },
  expectBulkDeleteListingHasNoMore = function expectBulkDeleteListingHasNoMore(
    dialog: LockedHTMLElement,
  ): void {
    expect(dialog.textContent).not.toContain("more");
  },
  setupTest = function setupTest(): void {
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
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        note({
          catalog: "M1",
          grade: "66 EPQ",
          id: 1,
          images: [
            makeImage({
              localPath: "/api/images/notes/1/front-thumbnail.webp",
              type: "front",
              variant: "thumbnail",
            }),
          ],
          serial: "F23003895",
        }),
        note({ catalog: "M2", grade: "65 EPQ", id: 2, serial: "A.1773 0862" }),
        note({
          catalog: "M3",
          grade: "55",
          id: THIRD_NOTE_ID,
          serial: "N.983 0026",
        }),
      ],
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(deleteNote).mockResolvedValue({
      note: note({ catalog: "M1", grade: "", id: 1, serial: "" }),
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

describe("a delete confirmation names the note", () => {
  test("the title carries the catalog number, not just the shared denomination", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("M2");

      {
        const dialog = await openDeleteFor(user, "M2");

        expect(
          within(dialog).getByText("Delete M2 · 1 Leu?"),
        ).toBeInTheDocument();
        expect(within(dialog).getByText(/A\.1773 0862/)).toBeInTheDocument();
        expect(
          within(dialog).getByText("This cannot be undone."),
        ).toBeInTheDocument();
      }
    });
  });

  test("the dialog shows the note's own picture", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("M1");

      {
        const dialog = await openDeleteFor(user, "M1"),
          thumbnail = requireElement(
            dialog.querySelector(".confirm-note-thumb"),
            "confirm note thumbnail",
          );

        expect(thumbnail).not.toBeNull();
        expect(thumbnail.getAttribute("src")).toContain("front-thumbnail.webp");
      }
    });
  });

  test("a bulk delete lists the notes it is about to remove", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("M1");
      await selectAllRows(container, user);
      await user.click(screen.getByRole("button", { name: "Delete" }));

      {
        const dialog = await screen.findByRole("dialog");

        expectBulkDeleteNotStarted(container);
        expectBulkDeleteListedNotes(dialog);
        expectBulkDeleteListingHasNoMore(dialog);
      }
    });
  });
});
