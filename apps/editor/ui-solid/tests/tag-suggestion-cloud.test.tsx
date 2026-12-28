/* oxlint-disable eslint/max-lines-per-function -- Scenario test bodies keep setup and assertions together. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import TagSuggestionCloud from "../src/components/note-form/tag-suggestion-cloud";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  noop = function noop(): void {
    return;
  };

describe("tag suggestion cloud", () => {
  test("suggestions reuse the table filter chip surface", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <TagSuggestionCloud
          onSelect={noop}
          selected={[]}
          vocabulary={["alpha", "beta"]}
        />
      );
      return result;
    });
    flushStagedWrites();

    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("table-filter-chip");
      expect(button).not.toHaveClass("tag");
    }
  });

  test("clicking a suggestion adds that tag", () => {
    expect.hasAssertions();

    const onSelect = vi.fn<(tagName: string) => void>();
    render(() => {
      const result = (
        <TagSuggestionCloud
          onSelect={onSelect}
          selected={[]}
          vocabulary={["alpha"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "alpha" }));
    flushStagedWrites();

    expect(onSelect).toHaveBeenCalledWith("alpha");
  });

  test("already-selected tags are not suggested", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <TagSuggestionCloud
          onSelect={noop}
          selected={["alpha"]}
          vocabulary={["alpha", "beta"]}
        />
      );
      return result;
    });
    flushStagedWrites();

    expect(screen.queryByRole("button", { name: "alpha" })).toBeNull();
    expect(screen.getByRole("button", { name: "beta" })).toBeInTheDocument();
  });
});
