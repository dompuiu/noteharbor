import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { makeCollection, makeNote } = fixturesModule,
  { deleteNote, getNote, getNotes, getTags } = apiModule;

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const ROW_HEIGHT = 43,
  notesState = { notes: [] as DomainTypes.Note[] },
  THIRD_NOTE_ID = 3,
  INITIAL_NOTE_COUNT = 3,
  note = function note(
    id: number,
    denomination: string,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id, ...overrides });
  },
  requireNotesNote = function requireNotesNote(id: number): DomainTypes.Note {
    const found = notesState.notes.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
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
    notesState.notes = [
      note(1, "AAAA", {
        catalog_number: "Fr. 1",
        url: "https://example.test/aaaa",
      }),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesState.notes.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...requireNotesNote(id) },
      };
      return returnValue;
    });
    vi.mocked(deleteNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const removed = requireNotesNote(id);
      notesState.notes = notesState.notes.filter((entry) => entry.id !== id);
      return { note: removed };
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <LocationProbe />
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
  currentHash = function currentHash(): string {
    return screen.getByTestId("route-hash").textContent;
  },
  rowFor = function rowFor(denomination: string): HTMLTableRowElement {
    return requireElement(
      screen.getByText(denomination).closest<HTMLTableRowElement>("tr"),
    );
  },
  openSourceLink = async function openSourceLink(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    const link = screen.getByRole("link", { name: "AAAA" });

    expect(link).toHaveAttribute("href", "https://example.test/aaaa");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");

    // Stop `jsdom` from attempting the new-tab navigation; the click must still
    // Bubble so this proves the row's slideshow handler is suppressed.
    link.addEventListener(
      "click",
      (event: LockedDOMEvent) => {
        event.preventDefault();
      },
      {
        once: true,
      },
    );
    await user.click(link);
    return link;
  },
  registerInteractionTests = function registerInteractionTests(): void {
    test("every header cell is a column header", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable();
        await screen.findByText("AAAA");

        {
          const headerCells = [
            ...container.querySelectorAll(":scope thead th"),
          ];

          expect(headerCells.length).toBeGreaterThan(0);

          for (const cell of headerCells) {
            expect(cell).toHaveAttribute("scope", "col");
          }
        }
      });
    });

    test("the denomination links to the note's source URL, not the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        await openSourceLink(user);

        expect(currentHash()).not.toContain("slideshow");
      });
    });

    test("a note without a source URL renders its denomination as text", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();
        await screen.findByText("BBBB");

        expect(
          screen.queryByRole("link", { name: "BBBB" }),
        ).not.toBeInTheDocument();
      });
    });

    test("the source URL stays reachable from the row menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        await user.click(
          screen.getByRole("button", { name: "Actions for AAAA" }),
        );

        {
          const source = await screen.findByRole("menuitem", {
            name: "Open source",
          });

          expect(source).toHaveAttribute("href", "https://example.test/aaaa");
        }
      });
    });

    test("arrow keys still move the row cursor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        rowFor("AAAA").focus();

        expect(rowFor("AAAA")).toHaveFocus();

        await user.keyboard("{ArrowDown}");

        await waitFor(() => {
          expect(rowFor("BBBB")).toHaveFocus();
        });

        expect(rowFor("BBBB")).toHaveClass("table-row-link--active");
      });
    });

    test("enter on the focused row still opens the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        rowFor("AAAA").focus();
        await user.keyboard("{Enter}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1");
        });
      });
    });

    test("clicking the row still opens the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        await user.click(rowFor("AAAA"));

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1");
        });
      });
    });

    test("focus returns to the replacement row after a delete", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("BBBB");

        await user.click(
          screen.getByRole("button", { name: "Actions for BBBB" }),
        );
        await user.click(screen.getByRole("menuitem", { name: "Delete" }));
        await user.click(
          within(await screen.findByRole("dialog")).getByRole("button", {
            name: "Delete",
          }),
        );

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });
        await waitFor(() => {
          expect(rowFor("CCCC")).toHaveFocus();
        });

        expect(rowFor("CCCC")).toHaveClass("table-row-link--active");
      });
    });

    test("a click on the selection cell toggles the checkbox", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        {
          const checkbox = within(rowFor("AAAA")).getByRole("checkbox"),
            cell = requireElement(checkbox.closest("td"));

          await user.click(cell);

          expect(checkbox).toBeChecked();
        }

        // The cell's own click still stops at the selection: it must not open
        // The note the way the rest of the row does.
        expect(currentHash()).not.toContain("slideshow");
      });
    });

    test("a click on the selection header cell selects every visible row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        {
          const selectAll = screen.getByRole("checkbox", {
              name: "Select all visible rows",
            }),
            cell = requireElement(selectAll.closest("th"));

          await user.click(cell);
        }

        for (const denomination of ["AAAA", "BBBB", "CCCC"]) {
          expect(
            within(rowFor(denomination)).getByRole("checkbox"),
          ).toBeChecked();
        }
      });
    });
  };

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

describe("notes table semantics", () => {
  test("announces body rows as rows, not as buttons", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("AAAA");

      {
        const bodyRows = within(
          requireElement(container.querySelector("tbody")),
        ).getAllByRole("row");

        expect(bodyRows).toHaveLength(INITIAL_NOTE_COUNT);

        for (const row of bodyRows) {
          expect(row.tagName).toBe("TR");
          expect(row).not.toHaveAttribute("role");
        }
      }

      // No row is exposed under its text as a button; the only buttons that
      // Mention a note are the per-row actions buttons.
      expect(
        screen.queryAllByRole("button", { name: /^(?:AAAA|BBBB|CCCC)$/ }),
      ).toHaveLength(0);
    });
  });

  registerInteractionTests();
});
