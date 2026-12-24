import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import semanticsSupport from "./notes-table.semantics.support";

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

const { INITIAL_NOTE_COUNT, renderTable, requireElement, setupTest } =
    semanticsSupport,
  expectBodyRowsArePlainRows = function expectBodyRowsArePlainRows(
    container: LockedHTMLElement,
  ): void {
    const bodyRows = within(
      requireElement(container.querySelector("tbody")),
    ).getAllByRole("row");

    expect(bodyRows).toHaveLength(INITIAL_NOTE_COUNT);

    for (const row of bodyRows) {
      expect(row.tagName).toBe("TR");
      expect(row).not.toHaveAttribute("role");
    }
  },
  expectHeaderCellsUseColScope = function expectHeaderCellsUseColScope(
    container: LockedHTMLElement,
  ): void {
    const headerCells = [...container.querySelectorAll(":scope thead th")];

    expect(headerCells.length).toBeGreaterThan(0);

    for (const cell of headerCells) {
      expect(cell).toHaveAttribute("scope", "col");
    }
  },
  bodyRowsScenario = async function bodyRowsScenario(): Promise<void> {
    const { container } = renderTable();
    await screen.findByText("AAAA");

    expectBodyRowsArePlainRows(container);

    // No row is exposed under its text as a button; the only buttons that
    // Mention a note are the per-row actions buttons.
    expect(
      screen.queryAllByRole("button", { name: /^(?:AAAA|BBBB|CCCC)$/ }),
    ).toHaveLength(0);
  },
  headerCellsScenario = async function headerCellsScenario(): Promise<void> {
    const { container } = renderTable();
    await screen.findByText("AAAA");

    expectHeaderCellsUseColScope(container);
  };

describe("notes table semantics", () => {
  test("announces body rows as rows, not as buttons", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, bodyRowsScenario);
  });

  test("every header cell is a column header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, headerCellsScenario);
  });
});
