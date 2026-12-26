import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import TagSuggestionCloud from "../../src/components/note-form/tag-suggestion-cloud";
import noop from "../support/noop";
import userEvent from "@testing-library/user-event";

const runChipSurface = function runChipSurface(): void {
    render(
      <TagSuggestionCloud
        onSelect={noop}
        selected={[]}
        vocabulary={["alpha", "beta"]}
      />,
    );

    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("table-filter-chip");
      expect(button).not.toHaveClass("tag");
    }
  },
  addsTag = async function addsTag(): Promise<void> {
    const onSelect = vi.fn<(tagName: string) => void>(),
      user = userEvent.setup();
    render(
      <TagSuggestionCloud
        onSelect={onSelect}
        selected={[]}
        vocabulary={["alpha"]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "alpha" }));

    expect(onSelect).toHaveBeenCalledWith("alpha");
  },
  hidesSelected = function hidesSelected(): void {
    render(
      <TagSuggestionCloud
        onSelect={noop}
        selected={["alpha"]}
        vocabulary={["alpha", "beta"]}
      />,
    );

    expect(screen.queryByRole("button", { name: "alpha" })).toBeNull();
    expect(screen.getByRole("button", { name: "beta" })).toBeInTheDocument();
  };

// The suggestions sit directly under the tags field, so they are the same
// Chip as the ones the field renders, minus the cross.
describe("tag suggestion cloud", () => {
  test("suggestions reuse the table filter chip surface", () => {
    expect.hasAssertions();

    runChipSurface();
  });

  test("clicking a suggestion adds that tag", async () => {
    expect.hasAssertions();

    await addsTag();
  });

  test("already-selected tags are not suggested", () => {
    expect.hasAssertions();

    hidesSelected();
  });
});
