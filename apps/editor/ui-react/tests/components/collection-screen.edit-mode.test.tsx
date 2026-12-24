import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import collectionScreenSupport from "./collection-screen.support";
import collectionsModule from "../../src/lib/collections";
import confirmDialogModule from "../../src/components/confirm-dialog";
import routesModule from "../../src/lib/routes";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { CATALOG_ROUTES } = routesModule,
  {
    collectionsContext,
    confirmControls,
    renderEdit,
    setupTest,
    typeCollectionName,
  } = collectionScreenSupport,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  expectTitleFocused = function expectTitleFocused(): void {
    const input = screen.getByRole("textbox", { name: "Collection name" });

    expect(document.activeElement).toBe(input);
  },
  expectSaveDisabled = function expectSaveDisabled(): void {
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  },
  runEscapeTitleWithoutSaving =
    async function runEscapeTitleWithoutSaving(): Promise<void> {
      const user = userEvent.setup(),
        renameCollection = vi.fn();
      vi.mocked(useCollections).mockReturnValue(
        collectionsContext({ renameCollection }),
      );
      renderEdit(2);
      expectTitleFocused();

      await user.keyboard("{Escape}");

      expect(renameCollection).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(screen.getByTestId("pathname")).toHaveTextContent(
          CATALOG_ROUTES.collection(2),
        );
      });
    },
  runSaveDisabledUntilRenamed =
    async function runSaveDisabledUntilRenamed(): Promise<void> {
      const user = userEvent.setup();
      renderEdit(2);
      expectSaveDisabled();

      await typeCollectionName(user, "Renamed");

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled();
      });
    },
  runRenameSave = async function runRenameSave(): Promise<void> {
    const user = userEvent.setup(),
      renameCollection = vi.fn().mockResolvedValue({ id: 2, name: "Renamed" });
    vi.mocked(useCollections).mockReturnValue(
      collectionsContext({ renameCollection }),
    );
    renderEdit(2);

    await typeCollectionName(user, "Renamed");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(renameCollection).toHaveBeenCalledWith(2, "Renamed");
    });
  },
  runCancelWithoutSaving =
    async function runCancelWithoutSaving(): Promise<void> {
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
    },
  runConfirmedDelete = async function runConfirmedDelete(): Promise<void> {
    const user = userEvent.setup(),
      deleteCollection = vi.fn().mockResolvedValue({ nextCollectionId: 1 });
    vi.mocked(useCollections).mockReturnValue(
      collectionsContext({ deleteCollection }),
    );
    vi.mocked(useConfirmation).mockReturnValue(
      confirmControls({ confirm: vi.fn().mockResolvedValue(true) }),
    );
    renderEdit(2);

    await user.click(screen.getByRole("button", { name: "Delete collection" }));

    await waitFor(() => {
      expect(deleteCollection).toHaveBeenCalledWith(2);
    });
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

vi.mock("../../src/components/notes-table", async () => {
  const notesTableModule = await import("./collection-screen.notes-table-mock"),
    returnValue = {
      default: notesTableModule.default,
    };
  return returnValue;
});

describe("collection screen edit focus", () => {
  test("focuses the title field on entering edit mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderEdit(2);
      expectTitleFocused();
    });
  });
});

describe("collection screen edit escape", () => {
  test("escape in the title leaves edit mode without saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEscapeTitleWithoutSaving);
  });
});

describe("collection screen edit save state", () => {
  test("save stays disabled until the name changes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSaveDisabledUntilRenamed);
  });
});

describe("collection screen edit rename save", () => {
  test("saving a rename goes through the context", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRenameSave);
  });
});

describe("collection screen edit default control", () => {
  test("offers no default-collection control", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderEdit(2);

      expect(
        screen.queryByRole("checkbox", { name: /default collection/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/new notes land here/i),
      ).not.toBeInTheDocument();
    });
  });
});

describe("collection screen edit cancel", () => {
  test("cancel returns to view without saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCancelWithoutSaving);
  });
});

describe("collection screen edit delete", () => {
  test("deleting goes through the context after confirmation", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runConfirmedDelete);
  });
});
