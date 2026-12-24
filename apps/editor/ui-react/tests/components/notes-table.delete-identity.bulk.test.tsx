import { describe, expect, test, vi } from "vitest";
import deleteIdentitySupport from "./notes-table.delete-identity.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const {
    expectBulkDeleteListedNotes,
    expectBulkDeleteListingHasNoMore,
    expectBulkDeleteNotStarted,
    renderTable,
    selectAllRows,
    setupTest,
  } = deleteIdentitySupport,
  runBulkDeleteListTest =
    async function runBulkDeleteListTest(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("M1");
      await selectAllRows(container, user);
      await user.click(screen.getByRole("button", { name: "Delete" }));
      {
        const dialog = await screen.findByRole("dialog");

        expectBulkDeleteNotStarted(container);
        expectBulkDeleteListedNotes(dialog);
        expectBulkDeleteListingHasNoMore(dialog);
      }
    };
vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/collections", () => {
  const returnValue = {
    default: {
      useCollections: (): {
        collections: { id: number; is_default: number; name: string }[];
      } => {
        const returnValue = {
          collections: [{ id: 1, is_default: 1, name: "Test" }],
        };
        return returnValue;
      },
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("a delete confirmation names the note", () => {
  test("a bulk delete lists the notes it is about to remove", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runBulkDeleteListTest);
  });
});
