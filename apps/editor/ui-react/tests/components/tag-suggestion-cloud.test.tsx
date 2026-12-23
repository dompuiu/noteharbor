import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import TagSuggestionCloud from "../../src/components/note-form/tag-suggestion-cloud";
import userEvent from "@testing-library/user-event";

describe("tag suggestion cloud", () => {
  // The suggestions sit directly under the tags field, so they are the same
  // Chip as the ones the field renders, minus the cross.
  test("suggestions reuse the table filter chip surface", () => {
    expect.hasAssertions();

    render(
      <TagSuggestionCloud
        onSelect={() => {}}
        selected={[]}
        vocabulary={["alpha", "beta"]}
      />,
    );

    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("table-filter-chip");
      expect(button).not.toHaveClass("tag");
    }
  });

  test("clicking a suggestion adds that tag", async () => {
    expect.hasAssertions();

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
  });

  test("already-selected tags are not suggested", () => {
    expect.hasAssertions();

    render(
      <TagSuggestionCloud
        onSelect={() => {}}
        selected={["alpha"]}
        vocabulary={["alpha", "beta"]}
      />,
    );

    expect(screen.queryByRole("button", { name: "alpha" })).toBeNull();
    expect(screen.getByRole("button", { name: "beta" })).toBeInTheDocument();
  });
});
