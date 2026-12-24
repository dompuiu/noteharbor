import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import semanticsSupport from "./notes-table.semantics.support";
import userEvent from "@testing-library/user-event";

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
    await import("./notes-table.semantics.virtualizer");
  return virtualizerModule;
});

const { currentHash, renderTable, rowFor, setupTest } = semanticsSupport,
  arrowKeysMoveCursor = async function arrowKeysMoveCursor(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    rowFor("AAAA").focus();

    expect(rowFor("AAAA")).toHaveFocus();

    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(rowFor("BBBB")).toHaveFocus();
    });

    expect(rowFor("BBBB")).toHaveClass("table-row-link--active");
  },
  enterOpensNote = async function enterOpensNote(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    rowFor("AAAA").focus();
    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });
  },
  clickOpensNote = async function clickOpensNote(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    await user.click(rowFor("AAAA"));

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });
  };

describe("notes table semantics", () => {
  test("arrow keys still move the row cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, arrowKeysMoveCursor);
  });

  test("enter on the focused row still opens the note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, enterOpensNote);
  });

  test("clicking the row still opens the note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, clickOpensNote);
  });
});
