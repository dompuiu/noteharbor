import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import collectionSwitchSupport from "./notes-table.collection-switch.support";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { setupTest } = collectionSwitchSupport,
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

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.collection-switch.virtualizer");
  return virtualizerModule;
});

const collections = [
    makeCollection({ id: 1, name: "First" }),
    makeCollection({ id: 2, name: "Second" }),
  ],
  tableFor = function tableFor(collectionIds: readonly number[]): JSX.Element {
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
  seedSavedTableState = function seedSavedTableState(): void {
    const savedStructure = JSON.stringify({
      sortDirection: "asc",
      sortKey: "id",
      visibleColumnKeys: ["id", "denomination"],
    });
    localStorage.setItem("noteharbor.notesTableState.1", savedStructure);
    localStorage.setItem("noteharbor.notesTableState.2", savedStructure);
  },
  runDeletedCollectionTest =
    async function runDeletedCollectionTest(): Promise<void> {
      seedSavedTableState();
      {
        const { rerender } = render(tableFor([1, 2]));
        await screen.findByText("C1-N101");
        rerender(tableFor([1]));
      }

      await waitFor(() => {
        expect(localStorage.getItem("noteharbor.notesTableState.2")).toBeNull();
      });

      expect(
        localStorage.getItem("noteharbor.notesTableState.1"),
      ).not.toBeNull();
    };

describe("notes table collection switch saved structure", () => {
  test("a deleted collection drops its saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeletedCollectionTest);
  });
});
