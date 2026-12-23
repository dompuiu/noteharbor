import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import apiModule from "../../src/lib/api";
import deferred from "../support/deferred";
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

const { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule,
  note = function note(
    id: number,
    denomination: string,
  ): ReturnType<typeof makeNote> {
    return makeNote({ denomination, display_order: id, id });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value: vi.fn(),
      writable: true,
    });
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        addEventListener: () => {},
        addListener: () => {},
        matches: false,
        removeEventListener: () => {},
        removeListener: () => {},
        toJSON: () => ({}),
      }),
    );
    vi.mocked(getNotes).mockResolvedValue({
      notes: [note(1, "AAAA"), note(2, "BBBB")],
    });
  },
  ROW_HEIGHT = 43,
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
  collectionNameField = function collectionNameField(): HTMLElement {
    return screen.getByRole("textbox", { name: "Collection name" });
  },
  clickRenameCollection = async function clickRenameCollection(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );
  },
  renameCollectionInPlace = async function renameCollectionInPlace(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const field = collectionNameField();

    expect(field).toHaveValue("Test");
    expect(document.activeElement).toBe(field);

    await user.clear(field);
    await user.type(field, "  Renamed  ");
    await user.keyboard("{Enter}");
  },
  expectRenameSaveButtonForm = async function expectRenameSaveButtonForm(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const field = collectionNameField();

    // The form owns the only commit pair, right after the field.
    expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
    expect(
      [...(field.closest("form")?.querySelectorAll("button") ?? [])].map(
        (button: { readonly textContent: string | null }) =>
          (button.textContent ?? "").trim(),
      ),
    ).toStrictEqual(["Save", "Cancel"]);

    await user.clear(field);
    await user.type(field, "  Renamed  ");
  },
  expectEmptyCollectionNameRefused =
    async function expectEmptyCollectionNameRefused(
      user: ReturnType<typeof userEvent.setup>,
      onRenameCollection: unknown,
    ): Promise<void> {
      const field = collectionNameField();

      await user.clear(field);
      await user.keyboard("{Enter}");

      expect(screen.getByRole("alert")).toHaveTextContent(
        "A collection name is required.",
      );
      expect(onRenameCollection).not.toHaveBeenCalled();
      expect(field).toBeInTheDocument();
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field).toHaveAccessibleDescription(
        "A collection name is required.",
      );
    },
  beginSavingRename = async function beginSavingRename(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<{ finish: () => void }> {
    const renameDeferred = deferred<true>(),
      onRenameCollection = vi.fn(async (_name: string) => {
        await Promise.resolve();
        await renameDeferred.promise;
      });

    renderTable({ onRenameCollection });
    await clickRenameCollection(user);
    {
      const field = collectionNameField();
      await user.clear(field);
      await user.type(field, "Renamed{Enter}");
      await waitFor(() => {
        expect(onRenameCollection).toHaveBeenCalledWith("Renamed");
      });
      return {
        finish: (): void => {
          renameDeferred.resolve(true);
        },
      };
    }
  },
  expectRejectedRename = async function expectRejectedRename(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const field = collectionNameField();

    await user.clear(field);
    await user.type(field, "Taken");
    await user.keyboard("{Enter}");

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "A collection with that name already exists.",
    );
    expect(field).toBeInTheDocument();
  },
  registerCollectionMenuTailTests =
    function registerCollectionMenuTailTests(): void {
      test("cancelling the delete dialog leaves the collection alone", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            onDeleteCollection = vi.fn();
          renderTable({
            onDeleteCollection,
            onRenameCollection: vi.fn(),
          });

          await user.click(
            await screen.findByRole("button", { name: "Collection actions" }),
          );
          await user.click(
            screen.getByRole("menuitem", { name: "Delete collection…" }),
          );
          await user.click(
            await screen.findByRole("button", { name: "Cancel" }),
          );

          expect(onDeleteCollection).not.toHaveBeenCalled();
        });
      });

      test("pressing e starts an inline rename instead of opening a route", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          renderTable({ onRenameCollection: vi.fn() });

          await screen.findByRole("button", { name: "Add note" });
          await user.keyboard("e");

          expect(
            screen.getByRole("textbox", { name: "Collection name" }),
          ).toBeInTheDocument();
          expect(screen.getByTestId("pathname")).toHaveTextContent(
            "/catalog/collections/1/view",
          );
        });
      });

      test("switching collections closes an open rename", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { rerender } = renderTable({ onRenameCollection: vi.fn() });

          await user.click(
            await screen.findByRole("button", {
              name: "Rename collection: Test",
            }),
          );

          expect(
            screen.getByRole("textbox", { name: "Collection name" }),
          ).toBeInTheDocument();

          rerender(
            <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
              <PathnameProbe />
              <NotesTable
                collection={makeCollection({ id: 2, name: "Other" })}
                collectionId={2}
                collections={[
                  makeCollection({ id: 1, name: "Test" }),
                  makeCollection({ id: 2, name: "Other" }),
                ]}
                collectionsError=""
                loadingCollections={false}
                onRenameCollection={vi.fn()}
              />
            </MemoryRouter>,
          );

          await waitFor(() => {
            expect(
              screen.queryByRole("textbox", { name: "Collection name" }),
            ).not.toBeInTheDocument();
          });
        });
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

describe("collection actions in the table header", () => {
  describe("inline collection rename", () => {
    test("the collection title renames in place", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onRenameCollection = vi.fn(async () => {});
        renderTable({ onRenameCollection });

        await clickRenameCollection(user);
        await renameCollectionInPlace(user);

        await waitFor(() => {
          expect(onRenameCollection).toHaveBeenCalledWith("Renamed");
        });
        await waitFor(() => {
          expect(
            screen.queryByRole("textbox", { name: "Collection name" }),
          ).not.toBeInTheDocument();
        });

        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "Rename collection: Test" }),
        );
      });
    });

    test("the inline rename commits from the Save button beside the name field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onRenameCollection = vi.fn(async () => {});
        renderTable({ onRenameCollection });

        await clickRenameCollection(user);
        await expectRenameSaveButtonForm(user);
        await user.click(screen.getByRole("button", { name: "Save" }));

        await waitFor(() => {
          expect(onRenameCollection).toHaveBeenCalledWith("Renamed");
        });

        expect(
          screen.queryByRole("textbox", { name: "Collection name" }),
        ).not.toBeInTheDocument();
      });
    });

    test("the inline rename's Cancel discards the draft without saving", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onRenameCollection = vi.fn();
        renderTable({ onRenameCollection });

        await user.click(
          await screen.findByRole("button", {
            name: "Rename collection: Test",
          }),
        );
        await user.type(
          screen.getByRole("textbox", { name: "Collection name" }),
          "Changed",
        );
        await user.click(screen.getByRole("button", { name: "Cancel" }));

        expect(onRenameCollection).not.toHaveBeenCalled();
        expect(
          screen.queryByRole("textbox", { name: "Collection name" }),
        ).not.toBeInTheDocument();

        await waitFor(() => {
          expect(
            screen.getByRole("button", { name: "Rename collection: Test" }),
          ).toHaveFocus();
        });
      });
    });

    test("escape cancels an inline rename without saving", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onRenameCollection = vi.fn();
        renderTable({ onRenameCollection });

        await user.click(
          await screen.findByRole("button", {
            name: "Rename collection: Test",
          }),
        );
        await user.type(
          screen.getByRole("textbox", { name: "Collection name" }),
          "Changed{Escape}",
        );

        expect(onRenameCollection).not.toHaveBeenCalled();
        expect(
          screen.queryByRole("textbox", { name: "Collection name" }),
        ).not.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Rename collection: Test" }),
        ).toHaveFocus();
      });
    });

    test("an empty collection name is refused", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onRenameCollection = vi.fn();
        renderTable({ onRenameCollection });
        await clickRenameCollection(user);

        await expectEmptyCollectionNameRefused(user, onRenameCollection);
      });
    });

    test("escape cannot abandon a rename that is already saving", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { finish } = await beginSavingRename(user);

        await user.keyboard("{Escape}");

        expect(
          screen.getByRole("textbox", { name: "Collection name" }),
        ).toBeInTheDocument();

        finish();
        await waitFor(() => {
          expect(
            screen.queryByRole("textbox", { name: "Collection name" }),
          ).not.toBeInTheDocument();
        });
      });
    });

    test("a rejected rename keeps the field and shows the server's message", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onRenameCollection = vi
            .fn()
            .mockRejectedValue(
              new Error("A collection with that name already exists."),
            );
        renderTable({ onRenameCollection });
        await clickRenameCollection(user);

        await expectRejectedRename(user);
      });
    });
  });

  test("the collection menu offers rename and delete", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable({
        onDeleteCollection: vi.fn(),
        onRenameCollection: vi.fn(),
      });

      await user.click(
        await screen.findByRole("button", { name: "Collection actions" }),
      );

      expect(
        screen.getByRole("menuitem", { name: "Rename" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("menuitem", { name: "Delete collection…" }),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("menuitem", { name: "Rename" }));

      expect(
        screen.getByRole("textbox", { name: "Collection name" }),
      ).toBeInTheDocument();
    });
  });

  test("delete asks first, then runs the action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onDeleteCollection = vi.fn(async () => {});
      renderTable({
        onDeleteCollection,
        onRenameCollection: vi.fn(),
      });

      await user.click(
        await screen.findByRole("button", { name: "Collection actions" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Delete collection…" }),
      );

      await expect(screen.findByRole("dialog")).resolves.toHaveTextContent(
        'Delete "Test"?',
      );

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => {
        expect(onDeleteCollection).toHaveBeenCalledTimes(1);
      });
    });
  });

  registerCollectionMenuTailTests();
});
