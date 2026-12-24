import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import notesTableFocusSupport from "./notes-table.focus-after-change.support";
import runWithSetupModule from "../support/run-with-setup";

var { chooseRowAction, renderTable, setupTest } = notesTableFocusSupport,
  openEditorOn = async function openEditorOn(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    await screen.findByText("AAAA");
    await chooseRowAction(user, "AAAA", "Edit");

    const field = await screen.findByLabelText("Denomination");
    await waitFor(() => {
      expect(field).toHaveFocus();
    });
    return field;
  },
  runEscapeBlursFieldTest =
    async function runEscapeBlursFieldTest(): Promise<void> {
      const user = userEvent.setup(),
        field = await openEditorOn(user);

      await user.keyboard("{Escape}");

      expect(field).not.toHaveFocus();
      expect(screen.getByLabelText("Denomination")).toBeInTheDocument();

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
      });
    },
  runEscapeClosesTest = async function runEscapeClosesTest(): Promise<void> {
    const user = userEvent.setup(),
      field = await openEditorOn(user);

    act(() => {
      field.blur();
    });

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  },
  registerEscapeTests = function registerEscapeTests(): void {
    test("escape blurs a focused field before it closes the editor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEscapeBlursFieldTest);
    });

    test("escape closes the editor in one press when no field is focused", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEscapeClosesTest);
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
          collections: [
            { id: 1, is_default: 1, name: "Test" },
            { id: 2, is_default: 0, name: "Archive" },
          ],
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

describe("note editor escape handling", () => {
  registerEscapeTests();
});
