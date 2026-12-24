import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import PositionPicker from "../../src/components/position-picker";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

const { makeNote } = fixturesModule,
  notes = [
    makeNote({
      catalog_number: "P-1",
      denomination: "Five",
      grade: "VF",
      id: 1,
      images: [],
    }),
    makeNote({
      catalog_number: "P-2",
      denomination: "Ten",
      grade: "AU",
      id: 2,
      images: [],
    }),
  ],
  ignoreSelect = function ignoreSelect(): void {
    // Ignore the selection in this render test.
  },
  renderPicker = function renderPicker(): void {
    render(
      <PositionPicker
        notes={notes}
        onSelect={ignoreSelect}
        selectedId={undefined}
      />,
    );
  },
  filterNameScenario = function filterNameScenario(): void {
    renderPicker();

    expect(
      screen.getByRole("textbox", {
        name: "Filter by denomination or catalog number",
      }),
    ).toBeInTheDocument();
  },
  filterNotesScenario = async function filterNotesScenario(): Promise<void> {
    const user = userEvent.setup();
    renderPicker();

    await user.type(
      screen.getByRole("textbox", {
        name: "Filter by denomination or catalog number",
      }),
      "Ten",
    );

    expect(screen.queryByText("Five")).not.toBeInTheDocument();
    expect(screen.getByText("Ten")).toBeInTheDocument();
  };

describe("position picker", () => {
  test("the filter input has an accessible name", () => {
    expect.hasAssertions();

    filterNameScenario();
  });

  test("typing filters the note list", async () => {
    expect.hasAssertions();

    await filterNotesScenario();
  });
});
