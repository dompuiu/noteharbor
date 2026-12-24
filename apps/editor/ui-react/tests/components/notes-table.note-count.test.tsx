import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import noteCountSupport from "./notes-table.note-count.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

// Kept in sync with the virtualizer mock's row height.
const { INITIAL_NOTE_COUNT, NOTE_COUNT_AFTER_ADD, renderTable, setupTest } =
    noteCountSupport,
  loadedListReportsSize =
    async function loadedListReportsSize(): Promise<void> {
      const { onNoteCountChange } = renderTable();

      await screen.findByText("AAAA");

      expect(onNoteCountChange).toHaveBeenCalledWith(1, INITIAL_NOTE_COUNT);
    },
  addedNoteRaisesReported =
    async function addedNoteRaisesReported(): Promise<void> {
      const user = userEvent.setup(),
        { onNoteCountChange } = renderTable();
      await screen.findByText("AAAA");

      await user.click(screen.getByRole("button", { name: "Add note" }));
      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add & close" }));

      await waitFor(() => {
        expect(onNoteCountChange).toHaveBeenLastCalledWith(
          1,
          NOTE_COUNT_AFTER_ADD,
        );
      });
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
      moveNotes: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/collections", async () => {
  const { default: collectionsModule } =
    await import("./notes-table.note-count.collections-mock");
  return collectionsModule;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("the collection badge follows the table's notes", () => {
  test("a loaded list reports its size", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, loadedListReportsSize);
  });

  test("a new note raises the reported count", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, addedNoteRaisesReported);
  });
});
