import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import deleteIdentitySupport from "./notes-table.delete-identity.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { openDeleteFor, renderTable, requireElement, setupTest } =
    deleteIdentitySupport,
  runTitleTest = async function runTitleTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("M2");
    {
      const dialog = await openDeleteFor(user, "M2");

      expect(
        within(dialog).getByText("Delete M2 · 1 Leu?"),
      ).toBeInTheDocument();
      expect(within(dialog).getByText(/A\.1773 0862/)).toBeInTheDocument();
      expect(
        within(dialog).getByText("This cannot be undone."),
      ).toBeInTheDocument();
    }
  },
  runPictureTest = async function runPictureTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("M1");
    {
      const dialog = await openDeleteFor(user, "M1"),
        thumbnail = requireElement(
          dialog.querySelector(".confirm-note-thumb"),
          "confirm note thumbnail",
        );

      expect(thumbnail).not.toBeNull();
      expect(thumbnail.getAttribute("src")).toContain("front-thumbnail.webp");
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
  test("the title carries the catalog number, not just the shared denomination", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTitleTest);
  });

  test("the dialog shows the note's own picture", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPictureTest);
  });
});
