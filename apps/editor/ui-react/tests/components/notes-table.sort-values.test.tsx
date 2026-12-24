import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";
import sortValuesSupport from "./notes-table.sort-values.support";
import userEvent from "@testing-library/user-event";

const { getNotes } = apiModule,
  {
    FOURTH_NOTE_ID,
    THIRD_NOTE_ID,
    columnValues,
    note,
    renderTable,
    setupTest,
  } = sortValuesSupport,
  mockDateNotes = function mockDateNotes(): void {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        note(1, { denomination: "Year only", issue_date: "1917" }),
        note(2, { denomination: "Oldest", issue_date: "07/12/1877" }),
        note(THIRD_NOTE_ID, {
          denomination: "Latest",
          issue_date: "12/21/1938",
        }),
        note(FOURTH_NOTE_ID, { denomination: "No date", issue_date: "" }),
      ],
    });
  },
  dateScenario = async function dateScenario(): Promise<void> {
    mockDateNotes();
    const user = userEvent.setup(),
      { container } = renderTable();
    await screen.findByText("Oldest");

    await user.click(await screen.findByRole("button", { name: "Date" }));

    await waitFor(() => {
      // `07/12/1877` sorts as text after `1917` and `12/21/1938`, which is
      // How the column used to read.
      expect(columnValues(container, "denomination")).toStrictEqual([
        "Oldest",
        "Year only",
        "Latest",
        "No date",
      ]);
    });
  },
  unreadableDateScenario =
    async function unreadableDateScenario(): Promise<void> {
      mockDateNotes();
      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("Oldest");
      {
        const dateButton = await screen.findByRole("button", { name: "Date" });
        await user.click(dateButton);
        await user.click(dateButton);
      }

      await waitFor(() => {
        expect(columnValues(container, "denomination")).toStrictEqual([
          "Latest",
          "Year only",
          "Oldest",
          "No date",
        ]);
      });
    };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      reorderNotes: vi.fn(),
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
    await import("./notes-table.virtualizer");
  return virtualizerModule;
});

describe("notes table orders a column by its value, not by its text", () => {
  test("date sorts chronologically across mixed date formats", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, dateScenario);
  });

  test("an unreadable date stays at the end in both directions", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, unreadableDateScenario);
  });
});
