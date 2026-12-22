import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import CollectionScreen from "../../src/components/collection-screen";
import type { ComponentProps } from "react";
import type NotesTable from "../../src/components/notes-table";
import collectionsModule from "../../src/lib/collections";
import confirmDialogModule from "../../src/components/confirm-dialog";
import fixturesModule from "../support/fixtures";
import routesModule from "../../src/lib/routes";
import runWithSetupModule from "../support/run-with-setup";
import toastModule from "../../src/components/toast";
import userEvent from "@testing-library/user-event";

const { CATALOG_ROUTES } = routesModule,
  { ToastProvider } = toastModule,
  { makeCollection } = fixturesModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  EmptyTableHead = function EmptyTableHead() {
    return (
      <thead>
        <tr>
          <th>ID</th>
        </tr>
      </thead>
    );
  },
  EmptyTableBody = function EmptyTableBody() {
    return (
      <tbody>
        <tr>
          <td>No notes are stored yet.</td>
        </tr>
      </tbody>
    );
  },
  EmptyNotesTable = function EmptyNotesTable() {
    return (
      <table>
        <EmptyTableHead />
        <EmptyTableBody />
      </table>
    );
  },
  TestRoutes = function TestRoutes() {
    return (
      <Routes>
        {/* Deleting the last collection lands here; the app's home redirect
          owns the real screen. */}
        <Route element={<></>} path="/catalog/collections" />
        <Route
          element={<CollectionScreen mode="view" />}
          path="/catalog/collections/:id/view"
        />
        <Route
          element={<CollectionScreen mode="edit" />}
          path="/catalog/collections/:id/edit"
        />
      </Routes>
    );
  },
  UPDATED_NOTE_COUNT = 4,
  UNKNOWN_COLLECTION_ID = 99,
  collectionsContext = function collectionsContext(
    overrides: Partial<CollectionsContextValue> = {},
  ): CollectionsContextValue {
    return {
      beginPendingCollection: vi.fn(),
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 3 }),
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
      ],
      collectionsError: "",
      collectionsErrorReason: undefined,
      connectionLostReason: undefined,
      createCollection: vi.fn(),
      deleteCollection: vi.fn(),
      discardPendingCollection: vi.fn(),
      loadingCollections: false,
      markDisconnected: vi.fn(),
      pendingCollection: undefined,
      refreshCollections: vi.fn(async () => {}),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn().mockResolvedValue([]),
      setCollectionNoteCount: vi.fn(),
      updatePendingCollectionName: vi.fn(),
      ...overrides,
    };
  },
  confirmControls = function confirmControls(
    overrides: Partial<ConfirmationApi> = {},
  ): ConfirmationApi {
    return {
      confirm: vi.fn().mockResolvedValue(false),
      dialog: undefined,
      isOpen: false,
      ...overrides,
    };
  },
  PathnameProbe = function PathnameProbe() {
    const { pathname } = useLocation();
    return <output data-testid="pathname">{pathname}</output>;
  },
  renderAt = function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <PathnameProbe />
        <ToastProvider>
          <TestRoutes />
        </ToastProvider>
      </MemoryRouter>,
    );
  },
  renderView = function renderView(id: number | string) {
    return renderAt(CATALOG_ROUTES.collection(id));
  },
  renderEdit = function renderEdit(id: number | string) {
    return renderAt(CATALOG_ROUTES.collectionEdit(id));
  },
  typeCollectionName = async function typeCollectionName(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
  ) {
    const input = screen.getByRole("textbox", { name: "Collection name" });
    await user.clear(input);
    await user.type(input, value);
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(useCollections).mockReturnValue(collectionsContext());
    vi.mocked(useConfirmation).mockReturnValue(confirmControls());
  };

vi.mock("../../src/lib/collections", () => {
  const returnValue = {
    default: {
      useCollections: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/components/confirm-dialog", () => {
  const returnValue = {
    default: {
      useConfirmation: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/components/notes-table", () => {
  type NotesTableProperties = ComponentProps<typeof NotesTable>;

  const returnValue = {
    default: ({
      collectionId,
      isNewCollection,
      draftCollectionName,
      onNewCollectionNameChange,
      onSaveNewCollection,
      onCancelNewCollection,
      savingNewCollection,
      draftCollectionError,
      isCollectionEditing,
      collectionEditName,
      onCollectionEditNameChange,
      onCollectionEditNameBlur,
      onCollectionEditNameKeyDown,
      collectionEditFieldRef,
      collectionEditError,
      onSaveCollectionEdit,
      onCancelCollectionEdit,
      onDeleteCollectionEdit,
      savingCollectionEdit,
      deletingCollectionEdit,
      canSaveCollectionEdit,
      onRenameCollection,
      onDeleteCollection,
      onNoteCountChange,
    }: NotesTableProperties) => {
      if (isNewCollection) {
        return (
          <div data-testid="notes-table" data-new-collection="true">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void onSaveNewCollection?.();
              }}
            >
              <input
                aria-label="Collection name"
                onChange={(event) =>
                  onNewCollectionNameChange?.(event.target.value)
                }
                value={draftCollectionName ?? ""}
              />
              <button
                aria-label="Save"
                disabled={savingNewCollection}
                onClick={() => onSaveNewCollection?.()}
                type="button"
              >
                Save
              </button>
              <button
                aria-label="Cancel"
                onClick={() => onCancelNewCollection?.()}
                type="button"
              >
                Cancel
              </button>
            </form>
            {Boolean(draftCollectionError) && (
              <p role="alert">{draftCollectionError}</p>
            )}
            <EmptyNotesTable />
            <button aria-label="Add note" disabled type="button">
              Add note
            </button>
          </div>
        );
      }
      if (isCollectionEditing) {
        let content;
        if (savingCollectionEdit) {
          content = "Saving…";
        } else {
          content = "Save";
        }
        return (
          <div
            data-collection-id={collectionId ?? ""}
            data-testid="notes-table"
          >
            <input
              aria-label="Collection name"
              onBlur={() => onCollectionEditNameBlur?.()}
              onChange={(event) =>
                onCollectionEditNameChange?.(event.target.value)
              }
              onKeyDown={(event) => onCollectionEditNameKeyDown?.(event)}
              ref={collectionEditFieldRef}
              value={collectionEditName ?? ""}
            />
            {Boolean(collectionEditError) && (
              <p role="alert">{collectionEditError}</p>
            )}
            <button
              disabled={deletingCollectionEdit}
              onClick={() => onDeleteCollectionEdit?.()}
              type="button"
            >
              Delete collection
            </button>
            <button
              disabled={savingCollectionEdit}
              onClick={() => onCancelCollectionEdit?.()}
              type="button"
            >
              Cancel
            </button>
            <button
              disabled={!canSaveCollectionEdit || savingCollectionEdit}
              onClick={() => onSaveCollectionEdit?.()}
              type="button"
            >
              {content}
            </button>
            Banknotes table
          </div>
        );
      }
      return (
        <div data-collection-id={collectionId ?? ""} data-testid="notes-table">
          Banknotes table
          <button onClick={() => onRenameCollection?.("Renamed")} type="button">
            Mock rename
          </button>
          <button onClick={() => onDeleteCollection?.()} type="button">
            Mock delete
          </button>
          <button
            onClick={() => onNoteCountChange?.(1, UPDATED_NOTE_COUNT)}
            type="button"
          >
            Mock note count
          </button>
        </div>
      );
    },
  };
  return returnValue;
});

type CollectionsContextValue = ReturnType<typeof useCollections>;
type ConfirmationApi = ReturnType<typeof useConfirmation>;

describe("collection screen view mode", () => {
  test("skips its own header copy since the banknotes table shows the name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderView(1);

      // The table owns the title now; the view keeps no panel of its own.
      expect(container.querySelector(".panel")).toBeNull();
      expect(screen.queryByRole("heading")).toBeNull();
      expect(screen.getByText("Banknotes table")).toBeInTheDocument();
    });
  });

  test("hands the table the route collection id for its notes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderView(2);

      expect(screen.getByTestId("notes-table")).toHaveAttribute(
        "data-collection-id",
        "2",
      );
    });
  });

  test("hands the table the provider's note-count writer", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        context = collectionsContext();
      vi.mocked(useCollections).mockReturnValue(context);

      renderView(1);
      await user.click(screen.getByRole("button", { name: "Mock note count" }));

      expect(context.setCollectionNoteCount).toHaveBeenCalledWith(
        1,
        UPDATED_NOTE_COUNT,
      );
    });
  });

  test("hands the table the collection editing state in edit mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderEdit(2);

      expect(screen.getByTestId("notes-table")).toHaveAttribute(
        "data-collection-id",
        "2",
      );
      expect(
        screen.getByRole("textbox", { name: "Collection name" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Delete collection" }),
      ).toBeInTheDocument();
    });
  });

  test("renames the route collection from the table's inline control", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        context = collectionsContext();
      vi.mocked(useCollections).mockReturnValue(context);

      renderView(2);
      await user.click(screen.getByRole("button", { name: "Mock rename" }));

      expect(context.renameCollection).toHaveBeenCalledWith(2, "Renamed");
    });
  });

  test("deletes the route collection and lands on the next one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        context = collectionsContext();
      vi.mocked(context.deleteCollection).mockResolvedValue({
        nextCollectionId: 1,
      });
      vi.mocked(useCollections).mockReturnValue(context);

      renderView(2);
      await user.click(screen.getByRole("button", { name: "Mock delete" }));

      await waitFor(() =>
        expect(context.deleteCollection).toHaveBeenCalledWith(2),
      );
      await waitFor(() => {
        const returnValue = expect(
          screen.getByTestId("pathname"),
        ).toHaveTextContent("/catalog/collections/1/view");
        return returnValue;
      });
    });
  });

  test("deleting the last collection goes back to the collections home", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        context = collectionsContext();
      vi.mocked(context.deleteCollection).mockResolvedValue({
        nextCollectionId: undefined,
      });
      vi.mocked(useCollections).mockReturnValue(context);

      renderView(2);
      await user.click(screen.getByRole("button", { name: "Mock delete" }));

      await waitFor(() => {
        const returnValue = expect(
          screen.getByTestId("pathname"),
        ).toHaveTextContent("/catalog/collections");
        return returnValue;
      });
    });
  });

  test("an unknown collection shows the not-found state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderView(UNKNOWN_COLLECTION_ID);

      expect(screen.getByText("Collection not found.")).toBeInTheDocument();
    });
  });
});

describe("collection screen edit mode", () => {
  test("focuses the title field on entering edit mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderEdit(2);

      const input = screen.getByRole("textbox", { name: "Collection name" });

      expect(document.activeElement).toBe(input);
    });
  });

  test("escape in the title leaves edit mode without saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        renameCollection = vi.fn();
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({ renameCollection }),
      );
      renderEdit(2);

      {
        const input = screen.getByRole("textbox", { name: "Collection name" });

        expect(document.activeElement).toBe(input);
      }
      await user.keyboard("{Escape}");

      expect(renameCollection).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(screen.getByTestId("pathname")).toHaveTextContent(
          CATALOG_ROUTES.collection(2),
        );
      });
    });
  });

  test("save stays disabled until the name changes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderEdit(2);

      {
        const save = screen.getByRole("button", { name: "Save" });

        expect(save).toBeDisabled();
      }

      await user.clear(
        screen.getByRole("textbox", { name: "Collection name" }),
      );
      await user.type(
        screen.getByRole("textbox", { name: "Collection name" }),
        "Renamed",
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled();
      });
    });
  });

  test("saving a rename goes through the context", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        renameCollection = vi
          .fn()
          .mockResolvedValue({ id: 2, name: "Renamed" });
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({ renameCollection }),
      );
      renderEdit(2);

      {
        const input = screen.getByRole("textbox", { name: "Collection name" });
        await user.clear(input);
        await user.type(input, "Renamed");
      }
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(renameCollection).toHaveBeenCalledWith(2, "Renamed");
      });
    });
  });

  test("offers no default-collection control", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderEdit(2);

      expect(
        screen.queryByRole("checkbox", { name: /default collection/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/new notes land here/i),
      ).not.toBeInTheDocument();
    });
  });

  test("cancel returns to view without saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        renameCollection = vi.fn();
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({ renameCollection }),
      );
      renderEdit(2);

      await typeCollectionName(user, "Changed");
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(renameCollection).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(screen.getByTestId("pathname")).toHaveTextContent(
          CATALOG_ROUTES.collection(2),
        );
      });
    });
  });

  test("deleting goes through the context after confirmation", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        deleteCollection = vi.fn().mockResolvedValue({ nextCollectionId: 1 });
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({ deleteCollection }),
      );
      vi.mocked(useConfirmation).mockReturnValue(
        confirmControls({ confirm: vi.fn().mockResolvedValue(true) }),
      );
      renderEdit(2);

      await user.click(
        screen.getByRole("button", { name: "Delete collection" }),
      );

      await waitFor(() => {
        expect(deleteCollection).toHaveBeenCalledWith(2);
      });
    });
  });
});

describe("collection screen new draft", () => {
  test("renders the view-like draft table with a focused title field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({
          pendingCollection: { id: "new", name: "Collection" },
        }),
      );
      renderEdit("new");

      const table = screen.getByTestId("notes-table");

      expect(table).toHaveAttribute("data-new-collection", "true");
      // View parity: an (empty) table and a disabled Add note, like the view.
      expect(table.querySelector("table")).not.toBeNull();
      expect(screen.getByRole("button", { name: "Add note" })).toBeDisabled();
      expect(
        screen.getByRole("textbox", { name: "Collection name" }),
      ).toHaveValue("Collection");
    });
  });

  test("a direct load stages a pending draft so the sidebar agrees", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const beginPendingCollection = vi.fn();
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({
          beginPendingCollection,
          pendingCollection: undefined,
        }),
      );
      renderEdit("new");

      expect(beginPendingCollection).toHaveBeenCalled();
    });
  });

  test("an untouched default name omits the name so the server picks a unique one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        createCollection = vi
          .fn()
          .mockResolvedValue({ id: 9, name: "Collection 2" });
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({
          createCollection,
          pendingCollection: { id: "new", name: "Collection" },
        }),
      );
      renderEdit("new");

      // The draft name is non-empty, so Save is enabled even with no edits.
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(createCollection).toHaveBeenCalledWith(undefined);
      });
    });
  });

  test("a typed draft name posts that name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        createCollection = vi.fn().mockResolvedValue({ id: 9, name: "Third" }),
        discardPendingCollection = vi.fn().mockReturnValue(true);
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({
          createCollection,
          discardPendingCollection,
          pendingCollection: { id: "new", name: "Collection" },
        }),
      );
      renderEdit("new");

      await typeCollectionName(user, "Third");
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(createCollection).toHaveBeenCalledWith("Third");
      });

      // Saving a draft is not a discard: no "discarded" message follows.
      expect(discardPendingCollection).not.toHaveBeenCalled();
      expect(
        screen.queryByText("Collection draft discarded."),
      ).not.toBeInTheDocument();
    });
  });

  test("typing a draft name updates the staged rail row before Save", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        createCollection = vi.fn(),
        updatePendingCollectionName = vi.fn();
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({
          createCollection,
          pendingCollection: { id: "new", name: "Collection" },
          updatePendingCollectionName,
        }),
      );
      renderEdit("new");

      {
        const input = screen.getByRole("textbox", { name: "Collection name" });
        await user.clear(input);
        await user.type(input, "Winter");
      }

      expect(updatePendingCollectionName).toHaveBeenLastCalledWith("Winter");
      // Nothing POSTs before Save.
      expect(createCollection).not.toHaveBeenCalled();
    });
  });

  test("cancel on a draft discards it without posting", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        createCollection = vi.fn(),
        discardPendingCollection = vi.fn().mockReturnValue(true);
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({
          createCollection,
          discardPendingCollection,
          pendingCollection: { id: "new", name: "Collection" },
        }),
      );
      renderEdit("new");

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(createCollection).not.toHaveBeenCalled();
      expect(discardPendingCollection).toHaveBeenCalled();
      // Cancel is a discard, and the shell says so.
      await expect(
        screen.findByText("Collection draft discarded."),
      ).resolves.toBeInTheDocument();
    });
  });
});
