import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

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

vi.mock("../../src/lib/collections", () => {
  const returnValue = {
    default: {
      useCollections: () => {
        const returnValue = {
          collections: [{ id: 1, is_default: 1, name: "Test" }],
        };
        return returnValue;
      },
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", () => {
  const returnValue = {
    default: ({ count }: { count: number }) => {
      const returnValue = {
        getTotalSize: () => count * ROW_HEIGHT,
        getVirtualItems: () => {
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
        measureElement: () => {},
        scrollToIndex: () => {},
        scrollToOffset: () => {},
      };
      return returnValue;
    },
  };
  return returnValue;
});

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 })),
  openRowMenu = async function openRowMenu(user: UserEvent) {
    await user.click(screen.getByRole("button", { name: "Actions for BBBB" }));
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element == undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  };

{
  const { makeCollection, makeNote } = fixturesModule,
    { deleteNote, getNotes, getTags } = apiModule,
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
    THIRD_NOTE_ID = 3,
    note = function note(id: number, denomination: string): DomainTypes.Note {
      return makeNote({
        denomination,
        display_order: id,
        id,
      });
    },
    renderTable = function renderTable() {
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
    deleteFromEditor = async function deleteFromEditor(user: UserEvent) {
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
    idCells = function idCells() {
      const checks = screen.getAllByRole("checkbox").filter((element) => {
        const label = element.getAttribute("aria-label") || "";
        return (
          label.startsWith("Select ") && label !== "Select all visible rows"
        );
      });

      return checks.map((check) => {
        const row = requireElement(check.closest("tr"), "checkbox row"),
          cells = row.querySelectorAll("td");
        return cells[2].textContent;
      });
    };

  class FakeResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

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
