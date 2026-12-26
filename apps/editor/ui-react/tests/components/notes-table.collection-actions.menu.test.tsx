import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import collectionActionsSupport from "./notes-table.collection-actions.support";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { PathnameProbe, renderTable, setupTest } = collectionActionsSupport,
  { makeCollection } = fixturesModule,
  openCollectionMenu = async function openCollectionMenu(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "Collection actions" }),
    );
  },
  otherCollectionTable = function otherCollectionTable(): JSX.Element {
    return (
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
      </MemoryRouter>
    );
  },
  expectCollectionMenuItems = function expectCollectionMenuItems(): void {
    expect(
      screen.getByRole("menuitem", { name: "Rename" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    ).toBeInTheDocument();
  },
  runCollectionMenuTest =
    async function runCollectionMenuTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable({
        onDeleteCollection: vi.fn(),
        onRenameCollection: vi.fn(),
      });
      await openCollectionMenu(user);

      expectCollectionMenuItems();

      await user.click(screen.getByRole("menuitem", { name: "Rename" }));

      expect(
        screen.getByRole("textbox", { name: "Collection name" }),
      ).toBeInTheDocument();
    },
  runDeleteCollectionTest =
    async function runDeleteCollectionTest(): Promise<void> {
      const user = userEvent.setup(),
        onDeleteCollection = vi.fn<() => Promise<void>>().mockResolvedValue();
      renderTable({ onDeleteCollection, onRenameCollection: vi.fn() });
      await openCollectionMenu(user);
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
    },
  runCancelDeleteTest = async function runCancelDeleteTest(): Promise<void> {
    const user = userEvent.setup(),
      onDeleteCollection = vi.fn();
    renderTable({ onDeleteCollection, onRenameCollection: vi.fn() });
    await openCollectionMenu(user);
    await user.click(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    );
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(onDeleteCollection).not.toHaveBeenCalled();
  },
  runInlineRenameShortcutTest =
    async function runInlineRenameShortcutTest(): Promise<void> {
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
    },
  openRenameFromTitle = async function openRenameFromTitle(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", {
        name: "Rename collection: Test",
      }),
    );
  },
  runSwitchClosesRenameTest =
    async function runSwitchClosesRenameTest(): Promise<void> {
      const user = userEvent.setup(),
        { rerender } = renderTable({ onRenameCollection: vi.fn() });

      await openRenameFromTitle(user);

      expect(
        screen.getByRole("textbox", { name: "Collection name" }),
      ).toBeInTheDocument();

      rerender(otherCollectionTable());

      await waitFor(() => {
        expect(
          screen.queryByRole("textbox", { name: "Collection name" }),
        ).not.toBeInTheDocument();
      });
    },
  registerCollectionMenuTestsOne =
    function registerCollectionMenuTestsOne(): void {
      test("the collection menu offers rename and delete", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runCollectionMenuTest);
      });

      test("delete asks first, then runs the action", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runDeleteCollectionTest);
      });

      test("cancelling the delete dialog leaves the collection alone", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runCancelDeleteTest);
      });
    },
  registerCollectionMenuTestsTwo =
    function registerCollectionMenuTestsTwo(): void {
      test("pressing e starts an inline rename instead of opening a route", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runInlineRenameShortcutTest);
      });

      test("switching collections closes an open rename", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runSwitchClosesRenameTest);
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
  registerCollectionMenuTestsOne();
  registerCollectionMenuTestsTwo();
});
