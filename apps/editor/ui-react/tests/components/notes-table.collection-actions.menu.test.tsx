import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import collectionActionsSupport from "./notes-table.collection-actions.support";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  { PathnameProbe, renderTable, setupTest } = collectionActionsSupport,
  { makeCollection } = fixturesModule;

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

describe("collection actions in the table header", () => {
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
      await user.click(await screen.findByRole("button", { name: "Cancel" }));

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
});
