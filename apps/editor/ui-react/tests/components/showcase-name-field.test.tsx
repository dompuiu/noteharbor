import { type JSX, useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import ShowcaseNameField from "../../src/components/showcase-name-field";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

var { makeCategory } = fixturesModule;

const CATEGORIES: DomainTypes.Category[] = [
    makeCategory({ id: 1, name: "Summer", showcase_count: 0 }),
    makeCategory({ id: 2, name: "Vienna", showcase_count: 0 }),
  ],
  Harness = function Harness({
    onDelete,
    suggestions = [],
  }: HarnessProperties): JSX.Element {
    const [value, setValue] = useState("");

    return (
      <ShowcaseNameField
        label="Category name"
        onChange={setValue}
        onDelete={onDelete}
        suggestions={suggestions}
        suggestionsLabel="Category suggestions"
        value={value}
      />
    );
  },
  openCategorySuggestions = async function openCategorySuggestions(
    user: ReturnType<typeof userEvent.setup>,
    query: string,
    keys = "{ArrowDown}",
  ): Promise<HTMLElement> {
    const input = screen.getByRole("combobox", { name: "Category name" });
    await user.type(input, query);
    await user.keyboard(keys);
    return input;
  };

interface HarnessProperties {
  readonly onDelete?: (suggestion: DomainTypes.Category) => void;
  readonly suggestions?: readonly DomainTypes.Category[];
}

describe("showcase name field", () => {
  test("a plain field has no suggestion list", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    {
      const input = screen.getByLabelText("Category name");
      await user.type(input, "Winter");

      expect(input).toHaveValue("Winter");
    }

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  test("the pool ranks starts-with first and Enter fills the field", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness suggestions={CATEGORIES} />);

    {
      const input = await openCategorySuggestions(user, "v");

      expect(
        screen.getByRole("listbox", { name: "Category suggestions" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: "Vienna" }),
      ).toBeInTheDocument();

      await user.keyboard("{Enter}");

      expect(input).toHaveValue("Vienna");
    }

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  test("an unused suggestion carries a delete action that does not pick it", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onDelete = vi.fn<(suggestion: DomainTypes.Category) => void>();
    render(<Harness onDelete={onDelete} suggestions={CATEGORIES} />);

    {
      const input = await openCategorySuggestions(user, "v");

      await user.click(
        screen.getByRole("button", {
          name: "Delete Vienna from the category pool",
        }),
      );

      expect(onDelete).toHaveBeenCalledWith(CATEGORIES[1]);
      expect(input).toHaveValue("v");

      expect(
        screen.getByRole("listbox", { name: "Category suggestions" }),
      ).toBeInTheDocument();
    }
  });

  test("delete removes the highlighted unused suggestion", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onDelete = vi.fn<(suggestion: DomainTypes.Category) => void>();
    render(<Harness onDelete={onDelete} suggestions={CATEGORIES} />);

    {
      const input = screen.getByRole("combobox", { name: "Category name" });
      await user.type(input, "v");
      await user.keyboard("{ArrowDown}{Delete}");

      expect(onDelete).toHaveBeenCalledWith(CATEGORIES[1]);
      expect(input).toHaveValue("v");
    }
  });

  test("a placed suggestion shows its showcase count instead of delete", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onDelete = vi.fn<(suggestion: DomainTypes.Category) => void>();
    render(
      <Harness
        onDelete={onDelete}
        suggestions={[
          makeCategory({ id: 3, name: "Shared", showcase_count: 2 }),
        ]}
      />,
    );

    {
      const input = await openCategorySuggestions(
        user,
        "s",
        "{ArrowDown}{Delete}",
      );

      expect(
        screen.getByRole("option", { name: "Shared, placed in 2 showcases" }),
      ).toBeInTheDocument();
      expect(screen.getByText("2 showcases")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", {
          name: "Delete Shared from the category pool",
        }),
      ).not.toBeInTheDocument();
      expect(onDelete).not.toHaveBeenCalled();
      expect(input).toHaveValue("s");
    }
  });
});
