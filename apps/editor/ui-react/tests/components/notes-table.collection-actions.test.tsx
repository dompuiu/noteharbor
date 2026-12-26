import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import collectionActionsSupport from "./notes-table.collection-actions.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    beginSavingRename,
    clickRenameCollection,
    expectEmptyCollectionNameRefused,
    expectRejectedRename,
    expectRenameSaveButtonForm,
    renderTable,
    renameCollectionInPlace,
    setupTest,
  } = collectionActionsSupport,
  expectRenameSavedAndClosed = async function expectRenameSavedAndClosed(
    onRenameCollection: (name: string) => Promise<void>,
  ): Promise<void> {
    await waitFor(() => {
      expect(onRenameCollection).toHaveBeenCalledWith("Renamed");
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).not.toBeInTheDocument();
    });
  },
  expectRenameButtonFocused =
    async function expectRenameButtonFocused(): Promise<void> {
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Rename collection: Test" }),
        ).toHaveFocus();
      });
    },
  runRenameInPlaceTest = async function runRenameInPlaceTest(): Promise<void> {
    const user = userEvent.setup(),
      onRenameCollection = vi.fn<() => Promise<void>>().mockResolvedValue();
    renderTable({ onRenameCollection });
    await clickRenameCollection(user);
    await renameCollectionInPlace(user);
    await expectRenameSavedAndClosed(onRenameCollection);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Rename collection: Test" }),
    );
  },
  runSaveButtonRenameTest =
    async function runSaveButtonRenameTest(): Promise<void> {
      const user = userEvent.setup(),
        onRenameCollection = vi.fn<() => Promise<void>>().mockResolvedValue();
      renderTable({ onRenameCollection });
      await clickRenameCollection(user);
      await expectRenameSaveButtonForm(user);
      await user.click(screen.getByRole("button", { name: "Save" }));
      await expectRenameSavedAndClosed(onRenameCollection);
    },
  runCancelRenameTest = async function runCancelRenameTest(): Promise<void> {
    const user = userEvent.setup(),
      onRenameCollection = vi.fn();
    renderTable({ onRenameCollection });
    await clickRenameCollection(user);

    await user.type(
      screen.getByRole("textbox", { name: "Collection name" }),
      "Changed",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onRenameCollection).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).not.toBeInTheDocument();

    await expectRenameButtonFocused();
  },
  runEscapeCancelRenameTest =
    async function runEscapeCancelRenameTest(): Promise<void> {
      const user = userEvent.setup(),
        onRenameCollection = vi.fn();
      renderTable({ onRenameCollection });
      await clickRenameCollection(user);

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
    },
  runEmptyNameTest = async function runEmptyNameTest(): Promise<void> {
    const user = userEvent.setup(),
      onRenameCollection = vi.fn();
    renderTable({ onRenameCollection });
    await clickRenameCollection(user);

    await expectEmptyCollectionNameRefused(user, onRenameCollection);
  },
  runEscapeSavingTest = async function runEscapeSavingTest(): Promise<void> {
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
  },
  runRejectedRenameTest =
    async function runRejectedRenameTest(): Promise<void> {
      const user = userEvent.setup(),
        onRenameCollection = vi
          .fn()
          .mockRejectedValue(
            new Error("A collection with that name already exists."),
          );
      renderTable({ onRenameCollection });
      await clickRenameCollection(user);

      await expectRejectedRename(user);
    },
  registerRenameTestsOne = function registerRenameTestsOne(): void {
    test("the collection title renames in place", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRenameInPlaceTest);
    });

    test("the inline rename commits from the Save button beside the name field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveButtonRenameTest);
    });

    test("the inline rename's Cancel discards the draft without saving", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCancelRenameTest);
    });
  },
  registerRenameTestsTwo = function registerRenameTestsTwo(): void {
    test("escape cancels an inline rename without saving", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEscapeCancelRenameTest);
    });

    test("an empty collection name is refused", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEmptyNameTest);
    });
  },
  registerRenameTestsThree = function registerRenameTestsThree(): void {
    test("escape cannot abandon a rename that is already saving", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEscapeSavingTest);
    });

    test("a rejected rename keeps the field and shows the server's message", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRejectedRenameTest);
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

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("collection actions in the table header", () => {
  describe("inline collection rename", () => {
    registerRenameTestsOne();
    registerRenameTestsTwo();
    registerRenameTestsThree();
  });
});
