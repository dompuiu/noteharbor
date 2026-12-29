/* oxlint-disable eslint/max-lines, unicorn-js/consistent-arrow-return-style -- The showcase-note-picker filters test suite mirrors the React scenarios and shares their fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "../support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import MemoryRouter from "../support/memory-router";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { chooseFilterField, filterFieldButton } = filterBarModule,
  { makeCollection, makeNote, makeShowcaseNode, makeTag } = fixturesModule,
  { getAllNotes } = apiModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22",
      collection_name: "Kingdom",
      collection_order: 1,
      denomination: "1 leu",
      id,
      images: [],
      issue_date: "1917",
      tags: [],
      ...overrides,
    });
  },
  filterInput = function filterInput(label: string): HTMLElement {
    return screen.getByRole("searchbox", { name: `Filter ${label}` });
  },
  commitChip = async function commitChip(
    user: UserEvent,
    label: string,
    value: string,
  ): Promise<void> {
    await chooseFilterField(user, label);
    await user.type(filterInput(label), String.raw`${value}{Enter}`);
  },
  rowLabels = function rowLabels(
    dialog: LockedHTMLElement,
  ): readonly (string | undefined)[] {
    return within(domTypeGuards.requireHTMLElement(dialog))
      .getAllByRole("checkbox")
      .filter((box: LockedElement) => box.closest(".showcase-note-row"))
      .map((box: LockedElement) => box.getAttribute("aria-label") ?? undefined);
  },
  // The mode control's name gains a `Flip:` prefix while the field has a draft,
  // So both states are found by the part that names the target mode.
  filterModeButton = function filterModeButton(): HTMLElement {
    return screen.getByRole("button", {
      name: /switch commit mode to Add \(currently/i,
    });
  },
  chooseSortHeader = async function chooseSortHeader(
    user: UserEvent,
    label: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: new RegExp(`^Sort by ${label}`) }),
    );
  },
  KINGDOM_1917_ID = 101,
  KINGDOM_1950_ID = 102,
  INFLATION_1920_ID = 103,
  INFLATION_1943_ID = 104,
  notes = [
    note(KINGDOM_1917_ID, {
      catalog_number: "22",
      denomination: "1 leu",
      issue_date: "1917",
    }),
    note(KINGDOM_1950_ID, {
      catalog_number: "22a",
      denomination: "2 lei",
      issue_date: "1950",
      tags: [makeTag({ name: "Rare" })],
    }),
    note(INFLATION_1920_ID, {
      catalog_number: "220",
      collection_name: "Inflation",
      collection_order: 2,
      denomination: "1 leu",
      issue_date: "1920",
      tags: [makeTag({ name: "Rare" })],
    }),
    note(INFLATION_1943_ID, {
      catalog_number: "M1",
      collection_name: "Inflation",
      collection_order: 2,
      denomination: "5 lei",
      issue_date: "1943",
    }),
  ],
  collections = [
    makeCollection({ id: 1, name: "Kingdom" }),
    makeCollection({ id: 2, name: "Inflation" }),
  ],
  renderPicker = function renderPicker(): ReturnType<typeof render> {
    return render(() => (
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          node={makeShowcaseNode({ children: [], id: 10, name: "Group" })}
          onAdd={vi.fn()}
          onClose={vi.fn<() => void>()}
        />
      </MemoryRouter>
    ));
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getAllNotes).mockResolvedValue({ notes });
  },
  openPicker = async function openPicker(): Promise<HTMLElement> {
    renderPicker();
    return screen.findByRole("dialog", { name: "Add notes" });
  },
  expectFieldMenuRaised = async function expectFieldMenuRaised(
    user: UserEvent,
  ): Promise<void> {
    await user.click(filterFieldButton());

    const menu = await screen.findByRole("menu", { name: "Filter field" });

    expect(menu).toHaveClass("showcase-picker-popover");
  },
  expectTagSuggestionsRaised =
    async function expectTagSuggestionsRaised(): Promise<void> {
      const suggestions = await screen.findByRole("listbox", {
        name: "Tag suggestions",
      });

      expect(suggestions).toHaveClass("showcase-picker-popover");
    },
  clickSortButton = async function clickSortButton(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name }));
  },
  checkRowLabels = function checkRowLabels(
    dialog: LockedHTMLElement,
    labels: readonly string[],
  ): void {
    expect(rowLabels(dialog)).toStrictEqual(labels);
  },
  CATALOG_FILTERED = ["1 leu · 1917 22 Kingdom", "2 lei · 1950 22a Kingdom"],
  DENOMINATION_FILTERED = [
    "1 leu · 1917 22 Kingdom",
    "1 leu · 1920 220 Inflation",
  ],
  NEGATED_FILTERED = [
    "1 leu · 1917 22 Kingdom",
    "1 leu · 1920 220 Inflation",
    "5 lei · 1943 M1 Inflation",
  ],
  NOTE_SORTED_ORDER = [
    "1 leu · 1917 22 Kingdom",
    "1 leu · 1920 220 Inflation",
    "2 lei · 1950 22a Kingdom",
    "5 lei · 1943 M1 Inflation",
  ],
  NOTE_REVERSED_ORDER = [
    "5 lei · 1943 M1 Inflation",
    "2 lei · 1950 22a Kingdom",
    "1 leu · 1917 22 Kingdom",
    "1 leu · 1920 220 Inflation",
  ],
  raisedLayerScenario = async function raisedLayerScenario(): Promise<void> {
    const user = userEvent.setup();

    await openPicker();
    await expectFieldMenuRaised(user);
    await user.keyboard("{Escape}");
    await chooseFilterField(user, "Tags");
    await user.type(filterInput("Tags"), "R");
    await expectTagSuggestionsRaised();
  },
  replaceChipsScenario = async function replaceChipsScenario(): Promise<void> {
    const user = userEvent.setup(),
      dialog = await openPicker();

    await commitChip(user, "Catalog", "22");
    checkRowLabels(dialog, CATALOG_FILTERED);

    // Replace clears the catalog chip instead of joining it.
    await commitChip(user, "Denomination", "1 leu");

    expect(dialog.querySelector(".table-filter-chips")).not.toHaveTextContent(
      "Catalog22",
    );
    expect(dialog.querySelector(".table-filter-chips")).toHaveTextContent(
      "Denomination1 leu",
    );

    checkRowLabels(dialog, DENOMINATION_FILTERED);
  },
  addModeScenario = async function addModeScenario(): Promise<void> {
    const user = userEvent.setup();

    renderPicker();
    {
      const dialog = await screen.findByRole("dialog", { name: "Add notes" });

      await commitChip(user, "Catalog", "22");
      // Replace clears the rail, so keep the first chip with Add before the
      // Second field joins it.
      await user.click(filterModeButton());
      await commitChip(user, "Denomination", "1 leu");
      await commitChip(user, "Catalog", "220");

      checkRowLabels(dialog, DENOMINATION_FILTERED);
    }
  },
  rangeScenario = async function rangeScenario(): Promise<void> {
    const user = userEvent.setup();

    renderPicker();
    {
      const dialog = await screen.findByRole("dialog", { name: "Add notes" });

      await user.type(filterInput("Catalog"), "22-25{Enter}");
      checkRowLabels(dialog, CATALOG_FILTERED);

      await commitChip(user, "Denomination", "!2 lei");

      checkRowLabels(dialog, NEGATED_FILTERED);
    }
  },
  sortScenario = async function sortScenario(): Promise<void> {
    const user = userEvent.setup();

    renderPicker();
    {
      const dialog = await screen.findByRole("dialog", { name: "Add notes" });

      await chooseSortHeader(user, "Note");
      checkRowLabels(dialog, NOTE_SORTED_ORDER);

      await clickSortButton(user, "Sort by Note, ascending");
      checkRowLabels(dialog, NOTE_REVERSED_ORDER);
    }

    expect(
      screen.getByRole("button", { name: "Sort by Note, descending" }),
    ).toBeInTheDocument();
  },
  registerFilterTests = function registerFilterTests(): void {
    test("its filter menus carry the raised layer class", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, raisedLayerScenario);
    });

    test("commits chips with Replace and clears another field's chips", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, replaceChipsScenario);
    });

    test("add mode widens the same field's OR run", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, addModeScenario);
    });
  },
  registerRangeAndSortTests = function registerRangeAndSortTests(): void {
    test("ranges and negation reach the picker like the Table", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, rangeScenario);
    });

    test("sorts from the header and reverses the direction", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, sortScenario);
    });
  };

describe("showcase note picker filter bar", () => {
  // Filter surfaces are portalled above the Add dialog's scrim.
  registerFilterTests();
  registerRangeAndSortTests();
});
