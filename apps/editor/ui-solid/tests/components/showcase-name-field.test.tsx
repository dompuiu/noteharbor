/* oxlint-disable eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- The showcase-name-field test suite mirrors the React scenarios and shares their fixtures and assertions. */
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "../support/solid-testing-library";
import type DomainTypes from "../../src/types/domain";
import ShowcaseNameField from "../../src/components/showcase-name-field";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

const { makeCategory } = fixturesModule,
  CATEGORIES: DomainTypes.Category[] = [
    makeCategory({ id: 1, name: "Summer", showcase_count: 0 }),
    makeCategory({ id: 2, name: "Vienna", showcase_count: 0 }),
  ],
  Harness = function Harness(properties: HarnessProperties): JSX.Element {
    const [value, setValue] = createSignal("");

    return (
      <ShowcaseNameField
        label="Category name"
        onChange={(next: string): void => {
          setValue(next);
        }}
        onDelete={properties.onDelete}
        suggestions={properties.suggestions ?? []}
        suggestionsLabel="Category suggestions"
        value={value()}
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
  },
  expectViennaSuggestion = function expectViennaSuggestion(): void {
    expect(
      screen.getByRole("listbox", { name: "Category suggestions" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Vienna" })).toBeInTheDocument();
  },
  clickDeleteVienna = async function clickDeleteVienna(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", {
        name: "Delete Vienna from the category pool",
      }),
    );
  },
  renderPlacedSuggestion = function renderPlacedSuggestion(
    onDelete: (suggestion: DomainTypes.Category) => void,
  ): void {
    render(() => (
      <Harness
        onDelete={onDelete}
        suggestions={[
          makeCategory({ id: 3, name: "Shared", showcase_count: 2 }),
        ]}
      />
    ));
  },
  expectPlacedSuggestionRow = function expectPlacedSuggestionRow(): void {
    expect(
      screen.getByRole("option", { name: "Shared, placed in 2 showcases" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2 showcases")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Delete Shared from the category pool",
      }),
    ).not.toBeInTheDocument();
  },
  plainFieldScenario = async function plainFieldScenario(): Promise<void> {
    const user = userEvent.setup();
    render(() => <Harness />);

    {
      const input = screen.getByLabelText("Category name");
      await user.type(input, "Winter");

      expect(input).toHaveValue("Winter");
    }

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  },
  rankedPoolScenario = async function rankedPoolScenario(): Promise<void> {
    const user = userEvent.setup();
    render(() => <Harness suggestions={CATEGORIES} />);

    {
      const input = await openCategorySuggestions(user, "v");

      expectViennaSuggestion();

      await user.keyboard("{Enter}");

      expect(input).toHaveValue("Vienna");
    }

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  },
  deleteActionScenario = async function deleteActionScenario(): Promise<void> {
    const user = userEvent.setup(),
      onDelete = vi.fn<(suggestion: DomainTypes.Category) => void>();
    render(() => <Harness onDelete={onDelete} suggestions={CATEGORIES} />);

    {
      const input = await openCategorySuggestions(user, "v");

      await clickDeleteVienna(user);

      expect(onDelete).toHaveBeenCalledWith(CATEGORIES[1]);
      expect(input).toHaveValue("v");

      expect(
        screen.getByRole("listbox", { name: "Category suggestions" }),
      ).toBeInTheDocument();
    }
  },
  highlightedDeleteScenario =
    async function highlightedDeleteScenario(): Promise<void> {
      const user = userEvent.setup(),
        onDelete = vi.fn<(suggestion: DomainTypes.Category) => void>();
      render(() => <Harness onDelete={onDelete} suggestions={CATEGORIES} />);

      {
        const input = screen.getByRole("combobox", { name: "Category name" });
        await user.type(input, "v");
        await user.keyboard("{ArrowDown}{Delete}");

        expect(onDelete).toHaveBeenCalledWith(CATEGORIES[1]);
        expect(input).toHaveValue("v");
      }
    },
  placedSuggestionScenario =
    async function placedSuggestionScenario(): Promise<void> {
      const user = userEvent.setup(),
        onDelete = vi.fn<(suggestion: DomainTypes.Category) => void>();
      renderPlacedSuggestion(onDelete);

      {
        const input = await openCategorySuggestions(
          user,
          "s",
          "{ArrowDown}{Delete}",
        );

        expectPlacedSuggestionRow();

        expect(onDelete).not.toHaveBeenCalled();
        expect(input).toHaveValue("s");
      }
    },
  registerFieldTests = function registerFieldTests(): void {
    test("a plain field has no suggestion list", async () => {
      expect.hasAssertions();

      await plainFieldScenario();
    });

    test("the pool ranks starts-with first and Enter fills the field", async () => {
      expect.hasAssertions();

      await rankedPoolScenario();
    });

    test("an unused suggestion carries a delete action that does not pick it", async () => {
      expect.hasAssertions();

      await deleteActionScenario();
    });
  },
  registerSuggestionTests = function registerSuggestionTests(): void {
    test("delete removes the highlighted unused suggestion", async () => {
      expect.hasAssertions();

      await highlightedDeleteScenario();
    });

    test("a placed suggestion shows its showcase count instead of delete", async () => {
      expect.hasAssertions();

      await placedSuggestionScenario();
    });
  };

interface HarnessProperties {
  readonly onDelete?: (suggestion: DomainTypes.Category) => void;
  readonly suggestions?: readonly DomainTypes.Category[];
}

describe("showcase name field", () => {
  registerFieldTests();
  registerSuggestionTests();
});
