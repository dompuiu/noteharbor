import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import collectionScreenSupport from "./collection-screen.support";
import collectionsModule from "../../src/lib/collections";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { collectionsContext, renderEdit, setupTest, typeCollectionName } =
    collectionScreenSupport,
  { useCollections } = collectionsModule;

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

vi.mock("../../src/components/notes-table", async () => {
  const notesTableModule = await import("./collection-screen.notes-table-mock"),
    returnValue = {
      default: notesTableModule.default,
    };
  return returnValue;
});

describe("collection screen new draft", () => {
  test("renders the view-like draft table with a focused title field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
      const beginPendingCollection = vi.fn<() => void>();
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
        updatePendingCollectionName = vi.fn<(name: string) => void>();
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
