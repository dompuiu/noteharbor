import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import notesTableSearchSupport from "./notes-table.search.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { getNotes } = apiModule,
  ROW_HEIGHT = 43,
  {
    chooseFilterField,
    finishCollectionSwitch,
    notesForCollection,
    openFilteredSlideshowAndNavigate,
    renderFilteredFirstCollection,
    renderTable,
    renderTableAndFind,
    requireElement,
    searchAllFields,
    setupTest,
  } = notesTableSearchSupport;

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

describe("notes table search interactions", () => {
  test("the count sentence follows the chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      await screen.findByText("Showing 3 of 3 notes · sorted by # ascending");

      await searchAllFields(user, "2300");

      await expect(
        screen.findByText("Showing 2 of 3 notes · sorted by # ascending"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("two fields AND together", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();

      await searchAllFields(user, "2300");

      await chooseFilterField(user, "Denomination");
      await user.type(
        await screen.findByRole("searchbox", {
          name: "Filter Denomination",
        }),
        "AAAA{Enter}",
      );

      {
        const table = screen.getByRole("table");
        await waitFor(() => {
          expect(within(table).queryByText("CCCC")).not.toBeInTheDocument();
        });

        expect(within(table).getByText("AAAA")).toBeInTheDocument();
        expect(within(table).queryByText("BBBB")).not.toBeInTheDocument();
      }
    });
  });

  test("clear all restores the full collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();

      await searchAllFields(user, "2300");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Clear all" }));

      await screen.findByText("BBBB");

      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();
      expect(
        screen.getByText("Showing 3 of 3 notes · sorted by # ascending"),
      ).toBeInTheDocument();
    });
  });

  test("no matches says the view is empty and offers the recovery", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();

      await searchAllFields(user, "no-such-note");

      await expect(
        screen.findByText("No notes match the active filters."),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByText("No notes in this collection yet."),
      ).not.toBeInTheDocument();

      {
        const emptyCell = requireElement<HTMLElement>(
          screen
            .getByText("No notes match the active filters.")
            .closest(".table-empty-cell"),
        );

        // The message lives in the frame that pins to the visible scrollport, not
        // Directly in the cell that spans the table's off-screen width.
        expect(
          emptyCell.querySelector(":scope > .table-empty-frame"),
        ).not.toBeNull();

        await user.click(
          within(emptyCell).getByRole("button", { name: "Clear filters" }),
        );
      }

      await expect(screen.findByText("AAAA")).resolves.toBeInTheDocument();
    });
  });

  test("an empty collection still says the collection is empty", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({ notes: [] });
      renderTable();

      const emptyText = await screen.findByText(
          "No notes in this collection yet.",
        ),
        emptyCell = requireElement<HTMLElement>(
          emptyText.closest(".table-empty-cell"),
        );

      expect(
        screen.queryByText("No notes match the active filters."),
      ).not.toBeInTheDocument();
      // Both ways a note can arrive are next to the sentence that says there are
      // None: adding one here, or bringing a list in through Import / Export.
      expect(
        within(emptyCell).getByRole("button", {
          name: "Add the first note",
        }),
      ).toBeInTheDocument();
      expect(
        within(emptyCell).getByRole("link", { name: "Import / Export" }),
      ).toHaveAttribute("href", "/catalog/import-export");
    });
  });

  test("switching collections clears the chips and a reload does not restore them", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockImplementation(async (collectionId) => {
        await Promise.resolve();
        return { notes: notesForCollection(collectionId) };
      });

      const user = userEvent.setup(),
        view = await renderFilteredFirstCollection(user);

      await finishCollectionSwitch(view);
    });
  });

  test("opening a note from a filtered view snapshots the chips and keeps next/previous in the matches", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();

      await searchAllFields(user, "2300");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      await openFilteredSlideshowAndNavigate(user);

      await expect(
        screen.findByRole("button", {
          name: "Edit All fields filter 2300",
        }),
      ).resolves.toBeInTheDocument();
    });
  });
});
