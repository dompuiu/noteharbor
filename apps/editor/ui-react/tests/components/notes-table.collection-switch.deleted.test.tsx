import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import collectionSwitchSupport from "./notes-table.collection-switch.support";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { scrollToOffsetMock, setupTest } = collectionSwitchSupport,
  { makeCollection } = fixturesModule;

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 }));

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
      scrollToOffset: (arguments__0: number) => void;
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
        scrollToOffset: (arguments__0: number) => void;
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
          scrollToOffset: (...arguments_: readonly [number]): void => {
            scrollToOffsetMock(...arguments_);
          },
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("notes table collection switch saved structure", () => {
  test("a deleted collection drops its saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const savedStructure = JSON.stringify({
        sortDirection: "asc",
        sortKey: "id",
        visibleColumnKeys: ["id", "denomination"],
      });
      localStorage.setItem("noteharbor.notesTableState.1", savedStructure);
      localStorage.setItem("noteharbor.notesTableState.2", savedStructure);

      {
        const collections = [
            makeCollection({ id: 1, name: "First" }),
            makeCollection({ id: 2, name: "Second" }),
          ],
          tableFor = (collectionIds: readonly number[]): JSX.Element => {
            const returnValue = (
              <MemoryRouter>
                <NotesTable
                  collection={collections[0]}
                  collectionId={1}
                  collections={collections.filter((collection) =>
                    collectionIds.includes(collection.id),
                  )}
                  collectionsError=""
                  loadingCollections={false}
                />
              </MemoryRouter>
            );
            return returnValue;
          },
          { rerender } = render(tableFor([1, 2]));
        await screen.findByText("C1-N101");

        rerender(tableFor([1]));
      }

      await waitFor(() => {
        expect(localStorage.getItem("noteharbor.notesTableState.2")).toBeNull();
      });

      expect(
        localStorage.getItem("noteharbor.notesTableState.1"),
      ).not.toBeNull();
    });
  });
});
