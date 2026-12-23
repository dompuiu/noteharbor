import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import collectionScreenSupport from "./collection-screen.support";
import collectionsModule from "../../src/lib/collections";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    UPDATED_NOTE_COUNT,
    UNKNOWN_COLLECTION_ID,
    collectionsContext,
    renderEdit,
    renderView,
    setupTest,
  } = collectionScreenSupport,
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

describe("collection screen view mode", () => {
  test("skips its own header copy since the banknotes table shows the name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { container } = renderView(1);

      // The table owns the title now; the view keeps no panel of its own.
      expect(container.querySelector(".panel")).toBeNull();
      expect(screen.queryByRole("heading")).toBeNull();
      expect(screen.getByText("Banknotes table")).toBeInTheDocument();
    });
  });

  test("hands the table the route collection id for its notes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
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

      await waitFor(() => {
        expect(context.deleteCollection).toHaveBeenCalledWith(2);
      });
      await waitFor(() => {
        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/collections/1/view",
        );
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
        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/collections",
        );
      });
    });
  });

  test("an unknown collection shows the not-found state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderView(UNKNOWN_COLLECTION_ID);

      expect(screen.getByText("Collection not found.")).toBeInTheDocument();
    });
  });
});
