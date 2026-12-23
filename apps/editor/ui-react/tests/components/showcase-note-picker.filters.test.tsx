import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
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
    return render(
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          node={makeShowcaseNode({ children: [], id: 10, name: "Group" })}
          onAdd={vi.fn()}
          onClose={vi.fn<() => void>()}
        />
      </MemoryRouter>,
    );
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
    };

describe("showcase note picker filter bar", () => {
  // The picker opens inside the Add dialog's scrim. Its filter surfaces are
  // Portalled to <body>, so each one carries the raised layer class that keeps
  // It clickable above that scrim.
  test("its filter menus carry the raised layer class", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      await openPicker();
      await expectFieldMenuRaised(user);
      await user.keyboard("{Escape}");
      await chooseFilterField(user, "Tags");
      await user.type(filterInput("Tags"), "R");
      await expectTagSuggestionsRaised();
    });
  });

  test("commits chips with Replace and clears another field's chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        dialog = await openPicker();

      await commitChip(user, "Catalog", "22");

      expect(rowLabels(dialog)).toStrictEqual([
        "1 leu · 1917 22 Kingdom",
        "2 lei · 1950 22a Kingdom",
      ]);

      // Replace is the default: the new field's chip clears the catalog chip
      // Instead of joining it.
      await commitChip(user, "Denomination", "1 leu");

      expect(dialog.querySelector(".table-filter-chips")).not.toHaveTextContent(
        "Catalog22",
      );
      expect(dialog.querySelector(".table-filter-chips")).toHaveTextContent(
        "Denomination1 leu",
      );
      expect(rowLabels(dialog)).toStrictEqual([
        "1 leu · 1917 22 Kingdom",
        "1 leu · 1920 220 Inflation",
      ]);
    });
  });

  test("add mode widens the same field's OR run", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

        expect(rowLabels(dialog)).toStrictEqual([
          "1 leu · 1917 22 Kingdom",
          "1 leu · 1920 220 Inflation",
        ]);
      }
    });
  });

  test("ranges and negation reach the picker like the Table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderPicker();
      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });

        await user.type(filterInput("Catalog"), "22-25{Enter}");

        expect(rowLabels(dialog)).toStrictEqual([
          "1 leu · 1917 22 Kingdom",
          "2 lei · 1950 22a Kingdom",
        ]);

        await commitChip(user, "Denomination", "!2 lei");

        expect(rowLabels(dialog)).toStrictEqual([
          "1 leu · 1917 22 Kingdom",
          "1 leu · 1920 220 Inflation",
          "5 lei · 1943 M1 Inflation",
        ]);
      }
    });
  });

  test("sorts from the header and reverses the direction", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderPicker();
      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });

        await chooseSortHeader(user, "Note");

        expect(rowLabels(dialog)).toStrictEqual([
          "1 leu · 1917 22 Kingdom",
          "1 leu · 1920 220 Inflation",
          "2 lei · 1950 22a Kingdom",
          "5 lei · 1943 M1 Inflation",
        ]);

        await user.click(
          screen.getByRole("button", { name: "Sort by Note, ascending" }),
        );

        expect(rowLabels(dialog)).toStrictEqual([
          "5 lei · 1943 M1 Inflation",
          "2 lei · 1950 22a Kingdom",
          "1 leu · 1917 22 Kingdom",
          "1 leu · 1920 220 Inflation",
        ]);
      }

      expect(
        screen.getByRole("button", { name: "Sort by Note, descending" }),
      ).toBeInTheDocument();
    });
  });

  test("filters by collection and tags", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderPicker();
      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });

        await commitChip(user, "Collection", "Kingdom");

        expect(rowLabels(dialog)).toStrictEqual([
          "1 leu · 1917 22 Kingdom",
          "2 lei · 1950 22a Kingdom",
        ]);

        // Replace clears the rail, so the tag narrows the collection only after
        // The Add latch.
        await user.click(filterModeButton());
        await commitChip(user, "Tags", "Rare");

        expect(rowLabels(dialog)).toStrictEqual(["2 lei · 1950 22a Kingdom"]);
      }
    });
  });

  test("sorts by collection order and a third click restores the default order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        dialog = await openPicker();

      await chooseSortHeader(user, "Collection");

      expect(rowLabels(dialog)).toStrictEqual([
        "1 leu · 1917 22 Kingdom",
        "2 lei · 1950 22a Kingdom",
        "1 leu · 1920 220 Inflation",
        "5 lei · 1943 M1 Inflation",
      ]);

      await user.click(
        screen.getByRole("button", { name: "Sort by Collection, ascending" }),
      );

      expect(rowLabels(dialog)).toStrictEqual([
        "1 leu · 1920 220 Inflation",
        "5 lei · 1943 M1 Inflation",
        "1 leu · 1917 22 Kingdom",
        "2 lei · 1950 22a Kingdom",
      ]);

      await user.click(
        screen.getByRole("button", { name: "Sort by Collection, descending" }),
      );

      expect(rowLabels(dialog)).toStrictEqual([
        "1 leu · 1917 22 Kingdom",
        "2 lei · 1950 22a Kingdom",
        "1 leu · 1920 220 Inflation",
        "5 lei · 1943 M1 Inflation",
      ]);

      expect(
        screen.getByRole("button", { name: "Sort by Collection" }),
      ).toBeInTheDocument();
    });
  });
});
