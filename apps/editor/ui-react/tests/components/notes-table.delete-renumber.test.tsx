import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 })),
  openRowMenu = async function openRowMenu(user: UserEvent): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for BBBB" }));
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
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

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

{
  const { makeCollection, makeNote } = fixturesModule,
    { deleteNote, getNotes, getTags } = apiModule,
    THIRD_NOTE_ID = 3,
    note = function note(id: number, denomination: string): DomainTypes.Note {
      return makeNote({
        denomination,
        display_order: id,
        id,
      });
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
        notes: [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")],
      });
      vi.mocked(getTags).mockResolvedValue({ tags: [] });
      vi.mocked(deleteNote).mockResolvedValue({ note: note(1, "AAAA") });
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
    deleteFromEditor = async function deleteFromEditor(
      user: UserEvent,
    ): Promise<void> {
      renderTable();
      await screen.findByText("BBBB");

      await openRowMenu(user);
      await user.click(screen.getByRole("menuitem", { name: "Edit" }));
      await screen.findByLabelText("Denomination");
      await user.click(screen.getByRole("button", { name: "Delete note" }));
      await user.click(
        within(await screen.findByRole("dialog")).getByRole("button", {
          name: "Delete",
        }),
      );
    },
    idCells = function idCells(): string[] {
      const checks = screen
        .getAllByRole("checkbox")
        .filter((element: LockedHTMLElement) => {
          const label = element.getAttribute("aria-label") ?? "";
          return (
            label.startsWith("Select ") && label !== "Select all visible rows"
          );
        });

      return checks.map((check: LockedHTMLElement) => {
        const row = requireElement(check.closest("tr"), "checkbox row"),
          cells = row.querySelectorAll("td");
        return cells[2].textContent;
      });
    };

  describe("deleting a note renumbers the ID column", () => {
    test("row delete closes the gap", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("BBBB");

        expect(idCells()).toStrictEqual(["1", "2", "3"]);

        await openRowMenu(user);
        await user.click(screen.getByRole("menuitem", { name: "Delete" }));
        await user.click(
          within(await screen.findByRole("dialog")).getByRole("button", {
            name: "Delete",
          }),
        );

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        expect(idCells()).toStrictEqual(["1", "2"]);
      });
    });

    test("editor delete closes the gap", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await deleteFromEditor(user);

        await waitFor(() => {
          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
        });

        expect(idCells()).toStrictEqual(["1", "2"]);
      });
    });
  });
}
