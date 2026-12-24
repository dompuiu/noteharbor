import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import scanningSupport from "./notes-table.scanning.support";
import userEvent from "@testing-library/user-event";

const {
    expectRowTranslationAlignment,
    expectSortableHeader,
    headerCell,
    renderTable,
    setupTest,
  } = scanningSupport,
  activeColumnAccentChevron =
    async function activeColumnAccentChevron(): Promise<void> {
      renderTable();
      await screen.findByText("AAAA");

      const orderHeader = headerCell("#"),
        denominationHeader = headerCell("Denomination"),
        user = userEvent.setup();

      // Every sortable header carries the decorative chevron; the stylesheet
      // Hides it until hover and holds it at full strength only on the sorted
      // Column, which is also the one wearing the active class.
      expectSortableHeader(orderHeader, true);
      expectSortableHeader(denominationHeader, false);

      await user.click(within(denominationHeader).getByRole("button"));

      expectSortableHeader(denominationHeader, true);
      expectSortableHeader(orderHeader, false);
    },
  alignsTextLeftDisplay =
    async function alignsTextLeftDisplay(): Promise<void> {
      const { container } = renderTable();
      await screen.findByText("AAAA");

      expect(headerCell("#")).toHaveClass("align-right");
      expect(headerCell("Serial")).toHaveClass("align-left");
      expect(headerCell("Front")).toHaveClass("align-center");

      expectRowTranslationAlignment("AAAA");

      // Every body cell is aligned through the same model metadata.
      for (const cell of container.querySelectorAll(
        ":scope tbody .table-row-link td",
      )) {
        expect(cell.className).toMatch(/\balign-(?:left|right|center)\b/);
      }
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
    await import("./notes-table.scanning.virtualizer");
  return virtualizerModule;
});

describe("notes table scanning", () => {
  test("keeps the active column accent and a chevron on every sortable header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, activeColumnAccentChevron);
  });

  test("aligns text left and the display order right", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, alignsTextLeftDisplay);
  });
});
