import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import collectionActionsSupport from "./notes-table.collection-actions.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  {
    beginSavingRename,
    clickRenameCollection,
    expectEmptyCollectionNameRefused,
    expectRejectedRename,
    expectRenameSaveButtonForm,
    renderTable,
    renameCollectionInPlace,
    setupTest,
  } = collectionActionsSupport;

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
});
