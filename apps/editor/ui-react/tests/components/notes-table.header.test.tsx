import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { makeCollection, makeNote } = fixturesModule,
  { chooseFilterField } = filterBarModule,
  { getNotes } = apiModule,
  ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
    });
  },
  _requireElement = function _requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  PathnameProbe = function PathnameProbe(): JSX.Element {
    const { pathname } = useLocation();
    return <output data-testid="pathname">{pathname}</output>;
  },
  renderTable = function renderTable(
    overrides: Readonly<Partial<NotesTableProperties>> = {},
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <PathnameProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
          {...overrides}
        />
      </MemoryRouter>,
    );
  },
  buttonLabelsIn = function buttonLabelsIn(
    container: LockedElement | null | undefined,
    label: string,
  ): readonly string[] {
    if (container === null || container === undefined) {
      throw new Error(`missing ${label}`);
    }
    const buttons = domTypeGuards
        .requireElement(container)
        .querySelectorAll("button"),
      labels: string[] = [];
    for (const button of buttons) {
      labels.push(button.textContent.trim());
    }
    return labels;
  },
  sortButtonLabels = function sortButtonLabels(
    container: LockedElement | null | undefined,
  ): readonly string[] {
    if (container === null || container === undefined) {
      throw new Error("missing table container");
    }
    const labels: string[] = [];
    for (const button of domTypeGuards
      .requireElement(container)
      .querySelectorAll(":scope thead tr:first-child .sort-button")) {
      labels[labels.length] = button.textContent.trim();
    }
    return labels;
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
    vi.mocked(getNotes).mockResolvedValue({
      notes: [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")],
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

describe("notes table header controls", () => {
  test("keeps Add note in the table rail without a collection selector", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      const addNote = await screen.findByRole("button", { name: "Add note" }),
        rail = document.querySelector(".table-rail");

      expect(
        screen.queryByLabelText("Active collection"),
      ).not.toBeInTheDocument();
      expect(rail).toContainElement(addNote);
      expect(document.querySelector(".panel-heading")).not.toContainElement(
        addNote,
      );
      expect(addNote).toHaveAttribute("data-shortcut", "a");
      expect(addNote.querySelector("kbd")).toBeNull();
    });
  });

  test("no longer shows the Import / Export link", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByRole("button", { name: "Add note" });

      expect(
        screen.queryByRole("link", { name: "Import or export" }),
      ).not.toBeInTheDocument();
    });
  });

  test("no longer links to the collection edit route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByRole("button", { name: "Add note" });

      expect(
        screen.queryByRole("link", { name: "Edit Test collection" }),
      ).not.toBeInTheDocument();
    });
  });

  test("heads the screen with the collection title above the card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();

      await screen.findByRole("button", { name: "Add note" });

      // The title is the screen's head, outside the card it names, and the
      // Catalog eyebrow stays gone: the sidebar already says which section this
      // Is, and a caption above the name only pushes the rows down.
      expect(container.querySelector(".collection-eyebrow")).toBeNull();

      {
        const title = screen.getByRole("heading", { name: "Test" }),
          heading = document.querySelector(".panel-heading");

        expect(heading).toContainElement(title);
        expect(document.querySelector(".table-shell")).not.toContainElement(
          title,
        );
      }
    });
  });

  test("shows the collection title as its rename control", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable({ onRenameCollection: vi.fn() });

      await screen.findByRole("button", { name: "Add note" });

      expect(screen.getByRole("heading", { name: /Test/ })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Rename collection: Test" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).not.toBeInTheDocument();
    });
  });

  test("pressing e opens an inline rename without leaving the view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable({ onRenameCollection: vi.fn() });

      await screen.findByRole("button", { name: "Add note" });

      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/catalog/collections/1/view",
      );

      await user.keyboard("e");

      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/catalog/collections/1/view",
      );
      expect(
        screen.getByRole("textbox", { name: "Collection name" }),
      ).toBeInTheDocument();
    });
  });

  test("pressing Escape in edit mode without row focus cancels the edit", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onCancelCollectionEdit = vi.fn<() => void>();
      render(
        <MemoryRouter initialEntries={["/catalog/collections/1/edit"]}>
          <NotesTable
            collection={makeCollection({ id: 1, name: "Test" })}
            collectionId={1}
            collections={[makeCollection({ id: 1, name: "Test" })]}
            collectionsError=""
            loadingCollections={false}
            isCollectionEditing
            collectionEditName="Test"
            onCancelCollectionEdit={onCancelCollectionEdit}
          />
        </MemoryRouter>,
      );

      await screen.findByRole("button", { name: "Delete collection" });
      await user.keyboard("{Escape}");

      expect(onCancelCollectionEdit).toHaveBeenCalledTimes(1);
    });
  });
});

describe("notes table header collection editing", () => {
  test("keeps Add note out of the rail while the collection is edited", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable({ collectionEditName: "Test", isCollectionEditing: true });

      await screen.findByRole("button", { name: "Delete collection" });

      expect(document.querySelector(".table-rail")).not.toBeNull();
      expect(
        screen.queryByRole("button", { name: "Add note" }),
      ).not.toBeInTheDocument();
    });
  });

  test("offers one commit pair beside the name field while the collection is edited", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable({ collectionEditName: "Test", isCollectionEditing: true });

      const deleteButton = await screen.findByRole("button", {
        name: "Delete collection",
      });

      // Cancel/Save sit right after the field; Delete stays in the rail.
      expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
      expect(
        buttonLabelsIn(
          screen
            .getByRole("textbox", { name: "Collection name" })
            .closest("form"),
          "collection form",
        ),
      ).toStrictEqual(["Save", "Cancel"]);
      expect(
        buttonLabelsIn(
          deleteButton.closest(".inline-actions"),
          "collection actions",
        ),
      ).toStrictEqual(["Delete collection"]);
    });
  });

  test("the inline Cancel leaves collection edit without saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onCancelCollectionEdit = vi.fn<() => void>();
      renderTable({
        collectionEditName: "Changed",
        isCollectionEditing: true,
        onCancelCollectionEdit,
      });

      await user.click(await screen.findByRole("button", { name: "Cancel" }));

      expect(onCancelCollectionEdit).toHaveBeenCalledTimes(1);
    });
  });

  test("the commit pair disables and shows progress while the edit saves", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable({
        canSaveCollectionEdit: true,
        collectionEditName: "Changed",
        isCollectionEditing: true,
        savingCollectionEdit: true,
      });

      await expect(
        screen.findByRole("button", { name: "Saving…" }),
      ).resolves.toBeDisabled();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    });
  });
});

describe("notes table header emphasis", () => {
  // Uppercasing is the stylesheet's job. Doing it in markup would make a
  // Screen reader shout "CATALOG #" for a column named "Catalog #".
  test("sort button labels keep sentence case for assistive tech", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();

      await screen.findByLabelText("Reorder AAAA");

      {
        const labels = sortButtonLabels(container);

        expect(labels.length).toBeGreaterThan(0);
        expect(labels).toContain("Denomination");
        expect(labels).toContain("Catalog #");
        expect(labels).not.toContain("DENOMINATION");
        expect(labels).not.toContain("CATALOG #");
      }
    });
  });

  test("only the sorted column carries the active sort class", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup(),
        idButton = await screen.findByRole("button", { name: /^#/ }),
        denominationButton = screen.getByRole("button", {
          name: /Denomination/,
        });

      expect(idButton.classList.contains("sort-button--active")).toBe(true);
      expect(denominationButton.classList.contains("sort-button--active")).toBe(
        false,
      );

      await user.click(denominationButton);

      expect(idButton.classList.contains("sort-button--active")).toBe(false);
      expect(denominationButton.classList.contains("sort-button--active")).toBe(
        true,
      );
    });
  });

  test("a committed chip carries the active state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup();

      await screen.findByText("AAAA");

      expect(
        screen.queryByRole("button", { name: /^Edit Denomination filter/ }),
      ).toBeNull();

      await chooseFilterField(user, "Denomination");
      await user.type(
        screen.getByRole("searchbox", { name: "Filter Denomination" }),
        "AA{Enter}",
      );

      await expect(
        screen.findByRole("button", {
          name: "Edit Denomination filter AA",
        }),
      ).resolves.toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: "Remove Denomination AA" }),
      );

      expect(
        screen.queryByRole("button", { name: /^Edit Denomination filter/ }),
      ).toBeNull();
    });
  });
});
