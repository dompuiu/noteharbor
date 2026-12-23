import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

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

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { makeCollection } = fixturesModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  },
  ROW_HEIGHT = 43,
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  renderNewCollection = function renderNewCollection(
    overrides: Readonly<Partial<NotesTableProperties>> = {},
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <NotesTable
          collection={undefined}
          collectionId={undefined}
          collections={[makeCollection({ id: 1, name: "Default" })]}
          collectionsError=""
          loadingCollections={false}
          isNewCollection
          draftCollectionName="Collection"
          onNewCollectionNameChange={vi.fn<(name: string) => void>()}
          onSaveNewCollection={vi.fn<() => void>()}
          onCancelNewCollection={vi.fn<() => void>()}
          savingNewCollection={false}
          draftCollectionError=""
          {...overrides}
        />
      </MemoryRouter>,
    );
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

describe("notes table new collection draft", () => {
  test("focuses the title field and offers exactly one Save and Cancel", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderNewCollection();

      const input = await screen.findByRole("textbox", {
        name: "Collection name",
      });

      expect(document.activeElement).toBe(input);
      expect(input).toHaveClass("showcase-name-field");

      // The title form owns the only commit pair, right after the field.
      expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
      expect(
        [
          ...requireElement(input.closest("form")).querySelectorAll("button"),
        ].map((button: LockedElement) => button.textContent.trim()),
      ).toStrictEqual(["Save", "Cancel"]);
    });
  });

  test("typing reports the draft name and submitting saves it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onNewCollectionNameChange = vi.fn<(name: string) => void>(),
        onSaveNewCollection = vi.fn<() => void>();
      renderNewCollection({ onNewCollectionNameChange, onSaveNewCollection });

      {
        const input = await screen.findByRole("textbox", {
          name: "Collection name",
        });
        await user.clear(input);
        await user.type(input, "Third");
      }

      expect(onNewCollectionNameChange).toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect(onSaveNewCollection).toHaveBeenCalledTimes(1);
    });
  });

  test("enter in the draft name saves it like the Save button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onSaveNewCollection = vi.fn();
      renderNewCollection({ onSaveNewCollection });

      {
        const input = await screen.findByRole("textbox", {
          name: "Collection name",
        });
        await user.type(input, "{Enter}");
      }

      expect(onSaveNewCollection).toHaveBeenCalledTimes(1);
    });
  });

  test("escape cancels the draft like Cancel", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onCancelNewCollection = vi.fn<() => void>();
      renderNewCollection({ onCancelNewCollection });

      {
        const input = await screen.findByRole("textbox", {
          name: "Collection name",
        });
        fireEvent.keyDown(input, { key: "Escape" });
      }

      expect(onCancelNewCollection).toHaveBeenCalledTimes(1);
    });
  });

  test("shows the same empty table without Add note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderNewCollection();

      // Same chrome as the view: headers, filter row, empty copy, footer summary.
      await expect(
        screen.findByText("Showing 0 of 0 notes · sorted by # ascending"),
      ).resolves.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "#" })).toBeInTheDocument();
      expect(screen.getByText("Front")).toBeInTheDocument();
      expect(
        screen.getByText(/No notes in this collection yet/),
      ).toBeInTheDocument();
      // The draft has no Add note: the actions mirror the collection edit
      // View, without Delete since there is nothing saved yet.
      expect(
        screen.queryByRole("button", { name: "Add note" }),
      ).not.toBeInTheDocument();
    });
  });

  test("omits Delete collection and never loads notes in the draft", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const loadedApiNamespace = await import("../../src/lib/api"),
        { getNotes } = loadedApiNamespace.default;
      renderNewCollection();

      await screen.findByText("Front");

      expect(
        screen.queryByRole("button", { name: "Delete collection" }),
      ).not.toBeInTheDocument();
      expect(getNotes).not.toHaveBeenCalled();
    });
  });

  test("surfaces the draft error under the title", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderNewCollection({
        draftCollectionError: "A collection name is required.",
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "A collection name is required.",
      );
    });
  });
});
