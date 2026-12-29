/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-note-picker filters sorting test suite mirrors the React scenarios and shares their fixtures and assertions. */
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

var { chooseFilterField } = filterBarModule,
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
  COLLECTION_FILTERED = ["1 leu · 1917 22 Kingdom", "2 lei · 1950 22a Kingdom"],
  TAGS_FILTERED = ["2 lei · 1950 22a Kingdom"],
  COLLECTION_ASC_ORDER = [
    "1 leu · 1917 22 Kingdom",
    "2 lei · 1950 22a Kingdom",
    "1 leu · 1920 220 Inflation",
    "5 lei · 1943 M1 Inflation",
  ],
  COLLECTION_DESC_ORDER = [
    "1 leu · 1920 220 Inflation",
    "5 lei · 1943 M1 Inflation",
    "1 leu · 1917 22 Kingdom",
    "2 lei · 1950 22a Kingdom",
  ],
  DEFAULT_ORDER = [
    "1 leu · 1917 22 Kingdom",
    "2 lei · 1950 22a Kingdom",
    "1 leu · 1920 220 Inflation",
    "5 lei · 1943 M1 Inflation",
  ],
  filterChipsScenario = async function filterChipsScenario(): Promise<void> {
    const user = userEvent.setup();

    renderPicker();
    {
      const dialog = await screen.findByRole("dialog", { name: "Add notes" });

      await commitChip(user, "Collection", "Kingdom");
      checkRowLabels(dialog, COLLECTION_FILTERED);

      // Replace clears the rail, so the tag narrows the collection only after
      // The Add latch.
      await user.click(filterModeButton());
      await commitChip(user, "Tags", "Rare");

      checkRowLabels(dialog, TAGS_FILTERED);
    }
  },
  sortCollectionScenario =
    async function sortCollectionScenario(): Promise<void> {
      const user = userEvent.setup(),
        dialog = await openPicker();

      await chooseSortHeader(user, "Collection");
      checkRowLabels(dialog, COLLECTION_ASC_ORDER);

      await clickSortButton(user, "Sort by Collection, ascending");
      checkRowLabels(dialog, COLLECTION_DESC_ORDER);

      await clickSortButton(user, "Sort by Collection, descending");
      checkRowLabels(dialog, DEFAULT_ORDER);

      expect(
        screen.getByRole("button", { name: "Sort by Collection" }),
      ).toBeInTheDocument();
    };

describe("showcase note picker filter bar", () => {
  test("filters by collection and tags", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, filterChipsScenario);
  });

  test("sorts by collection order and a third click restores the default order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, sortCollectionScenario);
  });
});
