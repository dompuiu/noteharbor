/* oxlint-disable solid/no-react-specific-props, eslint/max-lines-per-function -- Scenario test bodies keep setup and assertions together. */
import { describe, expect, test } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import FieldLabel from "../src/components/note-form/field-label";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness;

describe("field label", () => {
  test("renders its label, children, and source badge", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <FieldLabel
          htmlFor="note-denomination"
          label="Denomination"
          scrapedFrom="PMG"
          sourceId="note-denomination-source"
        >
          <span>Extra</span>
        </FieldLabel>
      );
      return result;
    });
    flushStagedWrites();

    expect(screen.getByText("Denomination")).toHaveAttribute(
      "for",
      "note-denomination",
    );
    expect(screen.getByText("Extra")).toBeInTheDocument();
    expect(screen.getByText("Scraped from PMG")).toBeInTheDocument();
    expect(screen.getByTitle("Scraped from PMG")).toHaveAttribute(
      "id",
      "note-denomination-source",
    );
  });

  test("omits the source badge without a scraped source", () => {
    expect.hasAssertions();

    render(() => <FieldLabel htmlFor="note-notes" label="Notes" />);
    flushStagedWrites();

    expect(screen.getByText("Notes")).toBeInTheDocument();
    expect(screen.queryByTitle(/Scraped/)).toBeNull();
  });
});
