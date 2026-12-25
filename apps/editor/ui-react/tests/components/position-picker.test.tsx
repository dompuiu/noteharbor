import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import PositionPicker from "../../src/components/position-picker";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

const { makeImage, makeNote } = fixturesModule,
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
  renderPicker = function renderPicker(
    notesToRender: readonly ReturnType<typeof makeNote>[] = notes,
  ): void {
    render(
      <PositionPicker
        notes={notesToRender}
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
  },
  datedNotes = [
    makeNote({
      catalog_number: "P-1",
      denomination: "Five",
      grade: "VF",
      id: 1,
      images: [makeImage()],
      issue_date: "1914",
    }),
    makeNote({
      catalog_number: "P-2",
      denomination: "Ten",
      grade: "AU",
      id: 2,
      images: [makeImage()],
    }),
    makeNote({
      denomination: "Twenty",
      id: 3,
      images: [makeImage()],
    }),
  ],
  dateBesideCatalogAndGradeScenario =
    function dateBesideCatalogAndGradeScenario(): void {
      renderPicker(datedNotes);

      expect(screen.getByText("P-1 · VF · 1914")).toBeInTheDocument();
    },
  missingDateScenario = function missingDateScenario(): void {
    renderPicker(datedNotes);

    expect(screen.getByText("P-2 · AU")).toBeInTheDocument();
  },
  emptyMetadataScenario = function emptyMetadataScenario(): void {
    renderPicker(datedNotes);

    expect(screen.getByText("—")).toBeInTheDocument();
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

describe("position picker metadata", () => {
  test("shows the issue date beside the catalog number and grade", () => {
    expect.hasAssertions();

    dateBesideCatalogAndGradeScenario();
  });

  test("omits the separator when the issue date is missing", () => {
    expect.hasAssertions();

    missingDateScenario();
  });

  test("shows the placeholder when metadata is empty", () => {
    expect.hasAssertions();

    emptyMetadataScenario();
  });
});
