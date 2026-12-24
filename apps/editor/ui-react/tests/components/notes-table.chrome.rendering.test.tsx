import { act, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import chromeAssertionsModule from "./notes-table.chrome.assertions";
import chromeSupportModule from "./notes-table.chrome.support";
import runWithSetupModule from "../support/run-with-setup";

const { assertLoadingTableChrome, assertLoadingTableFooterHidden } =
    chromeAssertionsModule,
  {
    collectionNotes,
    deferNotesLoad,
    note,
    renderTable,
    requireElement,
    rowFor,
    setupTest,
  } = chromeSupportModule,
  { getNotes } = apiModule,
  finishLoadingTable = async function finishLoadingTable(
    resolveNotes: ReturnType<typeof deferNotesLoad>,
  ): Promise<void> {
    act(() => {
      resolveNotes({ notes: collectionNotes });
    });

    await expect(screen.findByText("AAAA")).resolves.toBeInTheDocument();
    expect(document.querySelector(".table-loading")).toBeNull();
    expect(document.querySelector(".table-shell")).not.toBeNull();
  },
  runLoadingChromeTest = async function runLoadingChromeTest(): Promise<void> {
    const resolveNotes = deferNotesLoad();
    renderTable();

    // The table's own shape is on screen from the first frame: the card holds
    // The loading body, the heading above it names the collection, and the
    // Controls that need rows stay off.
    {
      const card = requireElement(
        document.querySelector<HTMLElement>(".table-shell.table-loading"),
        "loading table shell",
      );

      assertLoadingTableChrome(card);
      assertLoadingTableFooterHidden();
      await finishLoadingTable(resolveNotes);
    }
  },
  expectEmptyCells = function expectEmptyCells(row: LockedHTMLElement): void {
    // Serial, grade and tags are all absent on this note, and all three read
    // The same way instead of leaving a hole beside a dash.
    for (const key of ["serial", "grade", "tags"]) {
      const cell = row.querySelector(`td.table-col-${key}`);

      expect(cell).toHaveTextContent("-");
      expect(cell?.querySelector(".muted")).not.toBeNull();
    }
  },
  runEmptyFieldTest = async function runEmptyFieldTest(): Promise<void> {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [note(1, { denomination: "AAAA", serial: "", tags: [] })],
    });
    const { container } = renderTable();

    await screen.findByText("AAAA");
    {
      const row = rowFor(container, "AAAA");

      expectEmptyCells(row);
    }
  },
  registerRenderingTests = function registerRenderingTests(): void {
    test("the card holds its footprint while the notes load", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runLoadingChromeTest);
    });

    test("an empty field reads as the same muted dash everywhere in the row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEmptyFieldTest);
    });
  };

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
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table chrome rendering", () => {
  registerRenderingTests();
});
