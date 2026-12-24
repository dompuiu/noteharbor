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
  mockDenominationNotes = function mockDenominationNotes(): void {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        note(1, { denomination: "1,000 Lei" }),
        note(2, { denomination: "25 Bani" }),
        note(THIRD_NOTE_ID, { denomination: "100 Lei" }),
        note(FOURTH_NOTE_ID, { denomination: "1 Leu" }),
      ],
    });
  },
  mockGradeNotes = function mockGradeNotes(): void {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        note(1, { denomination: "A", grade: "66 EPQ" }),
        note(2, { denomination: "B", grade: "30" }),
        note(THIRD_NOTE_ID, { denomination: "C", grade: "70" }),
        note(FOURTH_NOTE_ID, { denomination: "D", grade: "55" }),
      ],
    });
  },
  expectGradeBadges = function expectGradeBadges(
    container: LockedHTMLElement,
  ): void {
    const badges = [...container.querySelectorAll(".table-grade")];

    expect(badges.map((badge: LockedElement) => badge.className)).toStrictEqual(
      [
        expect.stringContaining("table-grade--circulated"),
        expect.stringContaining("table-grade--choice"),
        expect.stringContaining("table-grade--unc"),
        expect.stringContaining("table-grade--unc"),
      ],
    );
  },
  denominationScenario = async function denominationScenario(): Promise<void> {
    mockDenominationNotes();
    const user = userEvent.setup(),
      { container } = renderTable();
    await screen.findByText("1,000 Lei");

    await user.click(
      await screen.findByRole("button", { name: "Denomination" }),
    );

    await waitFor(() => {
      expect(columnValues(container, "denomination")).toStrictEqual([
        "25 Bani",
        "1 Leu",
        "100 Lei",
        "1,000 Lei",
      ]);
    });
  },
  gradeScenario = async function gradeScenario(): Promise<void> {
    mockGradeNotes();
    const user = userEvent.setup(),
      { container } = renderTable();
    await screen.findByText("A");
    await user.click(await screen.findByRole("button", { name: "Grade" }));

    await waitFor(() => {
      expect(columnValues(container, "grade")).toStrictEqual([
        "30",
        "55",
        "66 EPQ",
        "70",
      ]);
    });

    // The bands are visible while scanning: uncirculated 65+, choice 50–64,
    // Circulated below.
    expectGradeBadges(container);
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

describe("notes table orders text values by their value", () => {
  test("denomination sorts by value across Bani and Lei", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, denominationScenario);
  });

  test("grade sorts numerically and reads as a graded value", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, gradeScenario);
  });
});
