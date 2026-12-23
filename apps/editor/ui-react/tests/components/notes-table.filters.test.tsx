import { type MockInstance, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

interface SavedTableState {
  readonly sortKey: string;
  readonly sortDirection: string;
  readonly visibleColumnKeys: readonly string[];
}

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: () => void;
    };
  } => {
    const ROW_HEIGHT = 43,
      returnValue = {
        default: ({
          count,
        }: {
          readonly count: number;
        }): {
          getTotalSize: () => number;
          getVirtualItems: () => {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[];
          measureElement: () => void;
          scrollToIndex: () => void;
          scrollToOffset: () => void;
        } => {
          const returnValue = {
            getTotalSize: (): number => count * ROW_HEIGHT,
            getVirtualItems: (): {
              end: number;
              index: number;
              key: number;
              size: number;
              start: number;
            }[] => {
              const returnValue = Array.from({ length: count }, (_, index) => {
                const returnValue = {
                  end: (index + 1) * ROW_HEIGHT,
                  index,
                  key: index,
                  size: ROW_HEIGHT,
                  start: index * ROW_HEIGHT,
                };
                return returnValue;
              });
              return returnValue;
            },
            measureElement: (): void => {},
            scrollToIndex: (): void => {},
            scrollToOffset: (): void => {},
          };
          return returnValue;
        },
      };
    return returnValue;
  },
);

const {
    THIRD_NOTE_ID,
    WRAPPING_UNIT_COUNT,
    WIDE_RAIL_WIDTH,
    WIDE_ACTIONS_WIDTH,
    MEDIUM_RAIL_WIDTH,
    MEDIUM_ACTIONS_WIDTH,
    NARROW_RAIL_WIDTH,
    NARROW_ACTIONS_WIDTH,
  } = vi.hoisted(() => {
    const returnValue = {
      MEDIUM_ACTIONS_WIDTH: 380,
      MEDIUM_RAIL_WIDTH: 900,
      NARROW_ACTIONS_WIDTH: 260,
      NARROW_RAIL_WIDTH: 640,
      THIRD_NOTE_ID: 3,
      WIDE_ACTIONS_WIDTH: 200,
      WIDE_RAIL_WIDTH: 1200,
      WRAPPING_UNIT_COUNT: 3,
    };
    return returnValue;
  }),
  isSavedTableState = function isSavedTableState(
    value: unknown,
  ): value is SavedTableState {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "sortDirection" in value &&
      typeof value.sortDirection === "string" &&
      "sortKey" in value &&
      typeof value.sortKey === "string" &&
      "visibleColumnKeys" in value &&
      Array.isArray(value.visibleColumnKeys)
    );
  },
  requireElement = function requireElement<T>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  filterInput = function filterInput(label: string): HTMLElement {
    return screen.getByLabelText(`Filter ${label}`);
  },
  // Replace clears the rail, so any commit that must keep the earlier chips
  // Latches Add first.
  latchAdd = async function latchAdd(user: UserEvent): Promise<void> {
    await user.keyboard("{Shift>}{Enter}{/Shift}");
  },
  // The mode control's name gains a `Flip:` prefix while the field has a draft,
  // So both states are found by the part that names the target mode.
  filterModeButton = function filterModeButton(target: string): HTMLElement {
    return screen.getByRole("button", {
      name: new RegExp(`switch commit mode to ${target} \\(currently`, "i"),
    });
  },
  pressKeyAndExpectFocus = async function pressKeyAndExpectFocus(
    user: UserEvent,
    key: string,
    element: LockedHTMLElement | undefined,
  ): Promise<void> {
    await user.keyboard(key);

    expect(element).toHaveFocus();
  },
  expectUnitLabelsAndConnectors = function expectUnitLabelsAndConnectors(
    units: readonly LockedElement[],
  ): void {
    const [first, second] = units;

    expect(first.querySelector(".table-filter-facet-label")).toHaveTextContent(
      "Company",
    );
    expect(first.querySelector(".table-filter-or")).toBeNull();
    expect(first.querySelector(".table-filter-and")).toBeNull();
    expect(second.querySelector(".table-filter-or")).not.toBeNull();
    expect(second.querySelector(".table-filter-chip-value")).toHaveTextContent(
      "PCGS",
    );
  },
  expectThirdUnitLabelAndConnector = function expectThirdUnitLabelAndConnector(
    units: readonly LockedElement[],
  ): void {
    const [third] = units.slice(2);

    expect(third.querySelector(".table-filter-and")).not.toBeNull();
    expect(third.querySelector(".table-filter-facet-label")).toHaveTextContent(
      "Serial",
    );
  },
  openTagSuggestions = async function openTagSuggestions(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.keyboard("{ArrowDown}");
    const list = await screen.findByRole("listbox", {
      name: "Tag suggestions",
    });
    return list;
  },
  openChipEditor = async function openChipEditor(
    user: UserEvent,
    buttonName: string,
    inputLabel: string,
  ): Promise<HTMLInputElement> {
    await user.click(screen.getByRole("button", { name: buttonName }));
    return screen.getByLabelText<HTMLInputElement>(inputLabel);
  },
  expectChipEditorFocus = function expectChipEditorFocus(
    editor: LockedHTMLInputElement,
    value: string,
  ): void {
    expect(editor).toHaveFocus();
    expect(editor.selectionStart).toBe(0);
    expect(editor.selectionEnd).toBe(value.length);
    expect(editor.closest(".table-filter-chip")).not.toBeNull();
  },
  openFindSearch = async function openFindSearch(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.keyboard("{Control>}f{/Control}");
    const input = screen.getByRole("searchbox", {
      name: "Find notes in this view",
    });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    return input;
  },
  expectTypingCommitHint = function expectTypingCommitHint(
    hint: LockedHTMLElement,
  ): void {
    const keycaps = hint.querySelectorAll("kbd");

    expect(hint).toHaveTextContent("replace");
    expect(hint).toHaveTextContent("·");
    expect(hint).toHaveTextContent("flip");
    expect(hint).toHaveTextContent("⇧⏎");
    expect(keycaps[0]).toHaveTextContent("⏎");
  },
  expectTypingCommitHintKeycapsAndButton =
    function expectTypingCommitHintKeycapsAndButton(
      hint: LockedHTMLElement,
    ): void {
      const keycaps = hint.querySelectorAll("kbd"),
        button = hint.querySelector("button");

      expect(keycaps[1]).toHaveTextContent("⇧⏎");
      expect(button).toHaveTextContent("flip");
      expect(button).toHaveAccessibleName(
        "Flip: switch commit mode to Add (currently Replace)",
      );
    },
  expectHiddenDenominationFilter =
    function expectHiddenDenominationFilter(): void {
      expect(
        screen.queryByRole("button", {
          name: "Edit Denomination filter 100",
        }),
      ).toBeNull();
    },
  expectDenominationFilterInMorePanel =
    async function expectDenominationFilterInMorePanel(
      user: UserEvent,
      more: LockedHTMLElement,
    ): Promise<void> {
      await user.click(domTypeGuards.requireElement(more));
      const panel = screen.getByRole("dialog", { name: "More filters" });
      await user.click(
        within(panel).getByRole("button", {
          name: "Edit Denomination filter 100",
        }),
      );

      expect(
        within(panel).getByRole("textbox", {
          name: "Edit Denomination filter",
        }),
      ).toBeInTheDocument();
    },
  expectTabOrder = async function expectTabOrder(
    user: UserEvent,
    expectedElements: readonly LockedHTMLElement[],
  ): Promise<void> {
    for (const element of expectedElements) {
      await user.tab();

      expect(element).toHaveFocus();
    }
  },
  expectShiftTabOrder = async function expectShiftTabOrder(
    user: UserEvent,
    expectedElements: readonly LockedHTMLElement[],
  ): Promise<void> {
    for (const element of expectedElements) {
      await user.tab({ shift: true });

      expect(element).toHaveFocus();
    }
  },
  filterHint = function filterHint(): HTMLElement | null {
    return document.querySelector<HTMLElement>(".table-filter-hint");
  },
  addNoteButton = function addNoteButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add note" });
  },
  columnsButton = function columnsButton(): HTMLElement {
    return screen.getByRole("button", { name: "Columns" });
  };

{
  class FakeResizeObserver {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  }

  let rectMock: MockInstance<() => DOMRect> = vi.fn<() => DOMRect>();

  const { chooseFilterField, filterFieldButton } = filterBarModule,
    { makeCollection, makeNote, makeTag } = fixturesModule,
    { getNotes } = apiModule,
    note = function note(
      id: number,
      overrides: Readonly<Partial<DomainTypes.Note>> = {},
    ): DomainTypes.Note {
      return makeNote({
        denomination: `NOTE-${id}`,
        display_order: id,
        id,
        ...overrides,
      });
    },
    filterChips = function filterChips(): HTMLElement {
      return requireElement(
        document.querySelector<HTMLElement>(".table-filter-chips"),
        "filter chips",
      );
    },
    readSavedTableState = function readSavedTableState(
      collectionId: number,
    ): SavedTableState {
      const raw = localStorage.getItem(
        `noteharbor.notesTableState.${collectionId}`,
      );

      if (raw === null) {
        throw new Error("missing saved table state");
      }

      {
        const parsed: unknown = JSON.parse(raw);
        if (!isSavedTableState(parsed)) {
          throw new TypeError("invalid saved table state");
        }
        return parsed;
      }
    },
    renderTable = function renderTable(hash = ""): ReturnType<typeof render> {
      return render(
        <MemoryRouter initialEntries={[`/catalog/collections/1/view${hash}`]}>
          <NotesTable
            collection={makeCollection({ id: 1, name: "Test" })}
            collectionId={1}
            collections={[makeCollection({ id: 1, name: "Test" })]}
            collectionsError=""
            loadingCollections={false}
          />
        </MemoryRouter>,
      );
    },
    chooseField = async function chooseField(
      user: UserEvent,
      label: string,
    ): Promise<void> {
      await chooseFilterField(user, label);
    },
    // Choose the field, type the value and commit it with Enter.
    commitChip = async function commitChip(
      user: UserEvent,
      label: string,
      value: string,
    ): Promise<void> {
      await chooseField(user, label);
      await user.type(filterInput(label), String.raw`${value}{Enter}`);
    },
    setupFiltersTable = async function setupFiltersTable(): Promise<UserEvent> {
      renderTable();
      const user = userEvent.setup();
      await screen.findByText("AAAA");
      return user;
    },
    typeFilterDraft = async function typeFilterDraft(
      user: UserEvent,
      label: string,
      value: string,
    ): Promise<void> {
      await chooseField(user, label);
      await user.type(filterInput(label), value);
    },
    commitAddChip = async function commitAddChip(
      user: UserEvent,
      label: string,
      value: string,
    ): Promise<void> {
      await latchAdd(user);
      await commitChip(user, label, value);
    },
    openFilterFieldMenu = async function openFilterFieldMenu(
      user: UserEvent,
    ): Promise<{
      checked: HTMLElement;
      checkedIndex: number;
      choices: HTMLElement[];
    }> {
      await user.click(filterFieldButton());
      const menu = screen.getByRole("menu", { name: "Filter field" }),
        choices = within(menu).getAllByRole("menuitemradio"),
        checked = requireElement(
          choices.find(
            (choice: LockedHTMLElement) =>
              choice.getAttribute("aria-checked") === "true",
          ),
          "checked field choice",
        );
      return { checked, checkedIndex: choices.indexOf(checked), choices };
    },
    expectThreeWrappedUnits = function expectThreeWrappedUnits(
      chips: LockedHTMLElement,
    ): readonly LockedElement[] {
      const units = [...chips.querySelectorAll(".table-filter-unit")];

      expect(units).toHaveLength(WRAPPING_UNIT_COUNT);
      expect(chips.querySelector(":scope > .table-filter-or")).toBeNull();

      return units;
    },
    chooseTagsFieldWithClosedSuggestions =
      async function chooseTagsFieldWithClosedSuggestions(
        user: UserEvent,
      ): Promise<HTMLElement> {
        expect(
          screen.queryByRole("listbox", { name: "Tag suggestions" }),
        ).toBeNull();

        await chooseField(user, "Tags");

        expect(filterInput("Tags")).toHaveFocus();
        expect(
          screen.queryByRole("listbox", { name: "Tag suggestions" }),
        ).toBeNull();
        expect(
          screen.getByRole("button", { name: "Show tag suggestions" }),
        ).toBeInTheDocument();

        const list = await openTagSuggestions(user);

        return list;
      },
    selectTagSuggestion = async function selectTagSuggestion(
      user: UserEvent,
      name: string,
    ): Promise<void> {
      await chooseField(user, "Tags");
      await user.keyboard("{ArrowDown}");
      const list = await screen.findByRole("listbox", {
        name: "Tag suggestions",
      });
      await user.click(within(list).getByRole("option", { name }));
    },
    pickTagSuggestionAfterTyping = async function pickTagSuggestionAfterTyping(
      user: UserEvent,
      query: string,
      name: string,
    ): Promise<void> {
      await chooseField(user, "Tags");
      await user.type(filterInput("Tags"), query);
      const list = await screen.findByRole("listbox", {
        name: "Tag suggestions",
      });
      await user.click(within(list).getByRole("option", { name }));
    },
    expectRefusedRangeKeepsCatalog22 =
      function expectRefusedRangeKeepsCatalog22(): void {
        expect(filterInput("Catalog")).toHaveValue("1-500");
        expect(screen.getByRole("status")).toHaveTextContent(
          "Up to 100 values per range",
        );
        expect(
          screen.getByRole("button", { name: "Edit Catalog filter 22" }),
        ).toBeInTheDocument();
      },
    commitRefusedRange = async function commitRefusedRange(
      user: UserEvent,
    ): Promise<void> {
      await typeFilterDraft(user, "Catalog", "1-500{Enter}");

      expect(screen.getByRole("status")).toBeInTheDocument();
    },
    replaceFilterDraft = async function replaceFilterDraft(
      user: UserEvent,
      value: string,
    ): Promise<void> {
      await user.clear(filterInput("Catalog"));
      await user.type(filterInput("Catalog"), value);
    },
    expectStatusAndCatalogInputCleared =
      function expectStatusAndCatalogInputCleared(): void {
        expect(screen.queryByRole("status")).toBeNull();
        expect(filterInput("Catalog")).toHaveValue("");
      },
    expectCatalogDraftFlippedToAdd =
      function expectCatalogDraftFlippedToAdd(): void {
        expect(filterInput("Catalog")).toHaveValue("23");
        expect(
          screen.queryByRole("button", { name: "Edit Catalog filter 23" }),
        ).toBeNull();
        expect(filterModeButton("Replace")).toBeInTheDocument();
        expect(screen.getByText("Commit mode: Add")).toBeInTheDocument();
      },
    expectTagListFlippedToAdd = function expectTagListFlippedToAdd(): void {
      expect(screen.queryByRole("button", { name: /^Edit Tags/ })).toBeNull();
      expect(filterModeButton("Replace")).toBeInTheDocument();
      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();
      expect(
        document.querySelector(".table-filter-mode-announcer"),
      ).toHaveAttribute("aria-live", "polite");
      expect(
        document.querySelector(".table-filter-mode-announcer"),
      ).toHaveTextContent("Commit mode: Add");
    },
    expectModeFlipKeepsCatalogDraft =
      function expectModeFlipKeepsCatalogDraft(): void {
        expect(filterInput("Catalog")).toHaveFocus();
        expect(filterInput("Catalog")).toHaveValue("23");
        expect(
          screen.queryByRole("button", { name: "Edit Catalog filter 23" }),
        ).toBeNull();
        expect(filterModeButton("Replace")).toBeInTheDocument();
      },
    expectModeControlAndInputFocus = function expectModeControlAndInputFocus(
      label: string,
    ): void {
      expect(filterModeButton(label)).toBeInTheDocument();
      expect(filterInput("Catalog")).toHaveFocus();
    },
    tabToModeControl = async function tabToModeControl(
      user: UserEvent,
      label: string,
    ): Promise<void> {
      await user.tab();

      expect(filterModeButton(label)).toHaveFocus();
    },
    expectWrappedRowShowsMoreFilters =
      function expectWrappedRowShowsMoreFilters(): void {
        const chips = filterChips();

        expect(
          within(chips).getByRole("button", { name: /more filters?$/ }),
        ).toBeInTheDocument();
        expect(
          within(chips).queryByRole("button", { name: "Edit Grade filter 66" }),
        ).toBeNull();
      },
    expectBothChipsWithoutCount = function expectBothChipsWithoutCount(): void {
      const chips = filterChips();

      expect(
        within(chips).getByRole("button", {
          name: "Edit Catalog filter Fr. 2300",
        }),
      ).toBeInTheDocument();
      expect(
        within(chips).getByRole("button", { name: "Edit Serial filter SER-1" }),
      ).toBeInTheDocument();
      expect(
        within(chips).queryByRole("button", { name: /more filter/ }),
      ).toBeNull();
    },
    collectionNotes = [
      note(1, {
        catalog_number: "Fr. 2300",
        denomination: "AAAA",
        grading_company: "PMG",
        serial: "SER-1",
      }),
      note(2, {
        catalog_number: "Fr. 500",
        denomination: "BBBB",
        grading_company: "PCGS",
        serial: "SER-2",
      }),
      note(THIRD_NOTE_ID, {
        catalog_number: "Fr. 2300",
        denomination: "CCCC",
        grading_company: "PMG",
        serial: "SER-3",
      }),
    ],
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      localStorage.clear();
      // The table reads a cold-open slideshow route from the real hash, not the
      // MemoryRouter's entry, so each test starts without one.
      history.replaceState(undefined, "", "/");
      vi.stubGlobal("ResizeObserver", FakeResizeObserver);
      rectMock = vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockReturnValue({
          bottom: 600,
          height: 600,
          left: 0,
          right: 1000,
          toJSON: () => ({}),
          top: 0,
          width: 1000,
          x: 0,
          y: 0,
        });
      vi.mocked(getNotes).mockResolvedValue({ notes: collectionNotes });
    },
    tagNotes = [
      note(1, { denomination: "AAAA", tags: [makeTag({ name: "2 digits" })] }),
      note(2, { denomination: "BBBB", tags: [makeTag({ name: "BNR: 298b" })] }),
      note(THIRD_NOTE_ID, { denomination: "CCCC" }),
    ],
    registerFieldMenuChipTests = function registerFieldMenuChipTests(): void {
      test("the table opens with one filter field and no chips", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderTable();

          await screen.findByText("AAAA");

          expect(filterFieldButton()).toHaveTextContent("Catalog");
          expect(
            screen.getByRole("searchbox", { name: "Filter Catalog" }),
          ).toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: "Clear all" }),
          ).toBeNull();
          // No chips yet, so the idle hint states the commit model in their slot.
          expect(document.querySelector(".table-filter-chips")).toBeNull();
          expect(
            document.querySelector(".table-filter-hint"),
          ).toHaveTextContent("New values replace every filter");
        });
      });

      test("the filter field carries an id and a name the browser can see", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderTable();

          await screen.findByText("AAAA");

          const input = screen.getByRole("searchbox", {
            name: "Filter Catalog",
          });

          expect(input.id).not.toBe("");
          expect(input).toHaveAttribute("name", "filter");
        });
      });

      test("the field menu marks the current field and focuses the input after a pick", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await user.click(filterFieldButton());

          {
            const menu = screen.getByRole("menu", { name: "Filter field" });

            expect(
              within(menu).getByRole("menuitemradio", { name: "Catalog" }),
            ).toHaveAttribute("aria-checked", "true");

            await user.click(
              within(menu).getByRole("menuitemradio", { name: "Serial" }),
            );
          }

          expect(screen.queryByRole("menu")).not.toBeInTheDocument();
          expect(filterFieldButton()).toHaveTextContent("Serial");
          expect(
            screen.getByRole("searchbox", { name: "Filter Serial" }),
          ).toHaveFocus();
        });
      });

      test("arrow keys walk the field menu and Home/End jump to the ends", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable(),
            { checked, checkedIndex, choices } =
              await openFilterFieldMenu(user);

          expect(checked).toHaveFocus();

          await pressKeyAndExpectFocus(
            user,
            "{ArrowDown}",
            choices[(checkedIndex + 1) % choices.length],
          );
          await pressKeyAndExpectFocus(user, "{ArrowUp}", checked);
          await pressKeyAndExpectFocus(user, "{End}", choices.at(-1));
          await pressKeyAndExpectFocus(user, "{Home}", choices[0]);
        });
      });

      test("enter commits a chip and clears the draft", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          expect(
            screen.getByRole("button", { name: "Edit Company filter PMG" }),
          ).toBeInTheDocument();
          expect(
            screen.getByRole("button", { name: "Remove Company PMG" }),
          ).toBeInTheDocument();
          // The first chip replaces the idle hint.
          expect(screen.queryByText(/^Pick a field/)).toBeNull();
          expect(filterInput("Company")).toHaveValue("");
        });
      });

      test("a committed chip filters the rows", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          await waitFor(() => {
            expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
          });

          expect(screen.getByText("AAAA")).toBeInTheDocument();
          expect(screen.getByText("CCCC")).toBeInTheDocument();
        });
      });

      test("typing alone does not filter until Enter", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await chooseField(user, "Company");
          await user.type(filterInput("Company"), "PCGS");

          // No chip, no rows hidden: the draft is not a filter yet.
          expect(screen.getByText("AAAA")).toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: /^Edit Company/ }),
          ).toBeNull();

          await user.keyboard("{Enter}");

          await expect(
            screen.findByRole("button", {
              name: "Edit Company filter PCGS",
            }),
          ).resolves.toBeInTheDocument();

          await waitFor(() => {
            expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
          });

          expect(screen.getByText("BBBB")).toBeInTheDocument();
        });
      });

      test("add mode keeps two chips on one field ORed", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          await latchAdd(user);
          await commitChip(user, "Company", "PCGS");

          expect(screen.getByText("or")).toBeInTheDocument();
          expect(screen.getByText("AAAA")).toBeInTheDocument();
          expect(screen.getByText("BBBB")).toBeInTheDocument();
          expect(screen.getByText("CCCC")).toBeInTheDocument();
        });
      });

      test("chips on different fields are ANDed", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          // Replace clears the rail, so combining fields needs the Add latch.
          await latchAdd(user);
          await commitChip(user, "Serial", "SER-3");

          expect(screen.getByText("and")).toBeInTheDocument();

          await waitFor(() => {
            expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
          });

          expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
          expect(screen.getByText("CCCC")).toBeInTheDocument();
        });
      });

      // The chip line wraps between units, so the connector and the field label
      // Have to travel with the chip they introduce: a wrapped line may begin with
      // "AND Company PM" but the previous line never ends on a bare "and". One chip
      // Per unit is also what lets a long ORed run wrap between chips rather than
      // Overflow past the chip block.
      test("a connector and a label are welded to their chip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          // Two values on one field need Add: Replace would swap the first chip.
          await commitAddChip(user, "Company", "PCGS");
          await commitChip(user, "Serial", "SER-3");

          // Three chips, three wrapping units: the OR run and the ANDed field each
          // Break between chips.
          {
            const chips = filterChips(),
              units = expectThreeWrappedUnits(chips);

            expect(
              chips.querySelector(":scope > .table-filter-and"),
            ).toBeNull();

            // The second value of a field leads with "or", the first with its label,
            // And the next field leads with "and" plus its label.
            expectUnitLabelsAndConnectors(units);
            expectThirdUnitLabelAndConnector(units);
          }
        });
      });
    },
    registerTagAndRangeChipTests =
      function registerTagAndRangeChipTests(): void {
        test("the Tags field opens its list only on typing or Down", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({
              notes: [
                note(1, {
                  denomination: "AAAA",
                  tags: [
                    makeTag({ name: "2 digits" }),
                    makeTag({ name: "BNR: 298b" }),
                  ],
                }),
                note(2, { denomination: "BBBB" }),
                note(THIRD_NOTE_ID, { denomination: "CCCC" }),
              ],
            });
            const user = await setupFiltersTable(),
              list = await chooseTagsFieldWithClosedSuggestions(user);

            expect(
              within(list).getByRole("option", { name: "2 digits" }),
            ).toBeInTheDocument();
            expect(filterInput("Tags")).toHaveFocus();

            await user.type(filterInput("Tags"), "2");

            expect(
              within(list).getByRole("option", { name: "2 digits" }),
            ).toBeInTheDocument();
            expect(
              within(list).getByRole("option", { name: "BNR: 298b" }),
            ).toBeInTheDocument();
            // Creating a tag belongs to the note editor, not the table filter.
            expect(
              within(list).queryByRole("option", { name: /Create/ }),
            ).toBeNull();
          });
        });

        test("picking a tag suggestion commits its chip", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({
              notes: [
                note(1, {
                  denomination: "AAAA",
                  tags: [makeTag({ name: "2 digits" })],
                }),
                note(2, { denomination: "BBBB" }),
                note(THIRD_NOTE_ID, { denomination: "CCCC" }),
              ],
            });
            const user = await setupFiltersTable();
            await selectTagSuggestion(user, "2 digits");

            await expect(
              screen.findByRole("button", {
                name: "Edit Tags filter 2 digits",
              }),
            ).resolves.toBeInTheDocument();
            expect(filterInput("Tags")).toHaveValue("");
            expect(
              screen.queryByRole("listbox", { name: "Tag suggestions" }),
            ).toBeNull();
          });
        });

        test("a tag pick follows Replace and clears every chip", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({
              notes: [
                note(1, {
                  denomination: "AAAA",
                  grading_company: "PMG",
                  tags: [makeTag({ name: "Rare" })],
                }),
                note(2, {
                  denomination: "BBBB",
                  grading_company: "PCGS",
                  tags: [makeTag({ name: "Rare" })],
                }),
              ],
            });
            const user = await setupFiltersTable();
            await commitChip(user, "Company", "PMG");
            await waitFor(() => {
              expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
            });

            await selectTagSuggestion(user, "Rare");

            // The tag pick commits through Replace, so the Company chip goes too.
            expect(
              screen.queryByRole("button", { name: "Edit Company filter PMG" }),
            ).toBeNull();
            await expect(
              screen.findByRole("button", {
                name: "Edit Tags filter Rare",
              }),
            ).resolves.toBeInTheDocument();
            expect(screen.getByText("BBBB")).toBeInTheDocument();
          });
        });

        test("an unknown tag has no create row but still commits on Enter", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({
              notes: [
                note(1, {
                  denomination: "AAAA",
                  tags: [makeTag({ name: "2 digits" })],
                }),
                note(2, { denomination: "BBBB" }),
                note(THIRD_NOTE_ID, { denomination: "CCCC" }),
              ],
            });
            const user = await setupFiltersTable();
            await chooseField(user, "Tags");
            await user.type(filterInput("Tags"), "never seen");

            expect(
              screen.getByRole("listbox", { name: "Tag suggestions" }),
            ).toBeInTheDocument();
            expect(screen.getByText("No matching tags.")).toBeInTheDocument();
            expect(screen.queryByRole("option", { name: /Create/ })).toBeNull();

            await user.keyboard("{Enter}");

            await expect(
              screen.findByRole("button", {
                name: "Edit Tags filter never seen",
              }),
            ).resolves.toBeInTheDocument();
          });
        });

        test("commas split one input into ORed chips", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = await setupFiltersTable();
            await commitChip(user, "Company", "PMG,PCGS");

            expect(
              screen.getByRole("button", { name: "Edit Company filter PMG" }),
            ).toBeInTheDocument();
            expect(
              screen.getByRole("button", { name: "Edit Company filter PCGS" }),
            ).toBeInTheDocument();
          });
        });

        test("a range commits one chip per value and filters by them", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({
              notes: [
                note(1, { catalog_number: "23", denomination: "AAAA" }),
                note(2, { catalog_number: "30", denomination: "BBBB" }),
                note(THIRD_NOTE_ID, {
                  catalog_number: "25a",
                  denomination: "CCCC",
                }),
              ],
            });
            const user = await setupFiltersTable();
            await commitChip(user, "Catalog", "22-25");

            // The rail states exactly what is filtered: one chip per value, just as
            // A comma list would have produced.
            for (const value of ["22", "23", "24", "25"]) {
              expect(
                screen.getByRole("button", {
                  name: `Edit Catalog filter ${value}`,
                }),
              ).toBeInTheDocument();
            }

            expect(filterInput("Catalog")).toHaveValue("");

            await waitFor(() => {
              expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
            });

            expect(screen.getByText("AAAA")).toBeInTheDocument();
            // Matching is unchanged, so the catalog prefix arm still matches 25a.
            expect(screen.getByText("CCCC")).toBeInTheDocument();
          });
        });

        test("a prefixed range commits prefixed chips", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = await setupFiltersTable();
            await commitChip(user, "Grade", "M1-M3");

            for (const value of ["M1", "M2", "M3"]) {
              expect(
                screen.getByRole("button", {
                  name: `Edit Grade filter ${value}`,
                }),
              ).toBeInTheDocument();
            }
          });
        });

        test("a slideshow link carrying a range opens with expanded chips", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const hash = "#slideshow/1?f_catalog_number=M1-M8";
            location.hash = hash;
            // The cold-open chips come from the real hash; the live route reads the
            // Router's, so the link has to seed both.
            renderTable(hash);

            // The table behind the slideshow states the same filter the link asked
            // For, one chip per value.
            await expect(
              screen.findByRole("button", {
                name: "Edit Catalog filter M1",
              }),
            ).resolves.toBeInTheDocument();
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter M8" }),
            ).toBeInTheDocument();
          });
        });

        test("a range wider than 100 refuses the commit and keeps the draft", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = await setupFiltersTable();
            await typeFilterDraft(user, "Catalog", "1-500{Enter}");

            // Nothing was committed and the typed range is still there to shorten.
            expect(filterInput("Catalog")).toHaveValue("1-500");
            expect(
              screen.queryByRole("button", { name: /^Edit Catalog/ }),
            ).toBeNull();
            expect(screen.getByText("AAAA")).toBeInTheDocument();

            // The refusal takes the commit hint's slot rather than opening a line.
            expect(screen.getByRole("status")).toHaveTextContent(
              "Up to 100 values per range",
            );
            expect(document.querySelector(".table-filter-enter")).toBeNull();
          });
        });

        test("typing after a refused range clears its note", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = await setupFiltersTable();
            await commitRefusedRange(user);

            // The next keystroke clears it; the note is about that one draft.
            await user.type(filterInput("Catalog"), "0");

            expect(screen.queryByRole("status")).toBeNull();
          });
        });
      },
    registerChipRemovalTests = function registerChipRemovalTests(): void {
      test("the refusal note clears on a successful commit and on reset", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitRefusedRange(user);
          await replaceFilterDraft(user, "1-5{Enter}");

          expect(screen.queryByRole("status")).toBeNull();
          expect(
            screen.getByRole("button", { name: "Edit Catalog filter 5" }),
          ).toBeInTheDocument();
          expect(filterInput("Catalog")).toHaveValue("");

          // Reset view drops the draft and its note together.
          await commitRefusedRange(user);
          await user.click(screen.getByRole("button", { name: "Reset view" }));

          expectStatusAndCatalogInputCleared();
        });
      });

      test("a leading ! negates a chip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "!PCGS");

          expect(
            screen.getByRole("button", { name: "Edit Company filter PCGS" }),
          ).toBeInTheDocument();

          await waitFor(() => {
            expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
          });

          expect(screen.getByText("AAAA")).toBeInTheDocument();
          expect(screen.getByText("CCCC")).toBeInTheDocument();

          // Editing keeps the negation tint, so the chip still reads as "not" while
          // Its value is being changed.
          await user.click(
            screen.getByRole("button", { name: "Edit Company filter PCGS" }),
          );

          expect(
            screen
              .getByLabelText("Edit Company filter")
              .closest(".table-filter-chip"),
          ).toHaveClass("table-filter-chip--negated");
        });
      });

      test("a duplicate value is not added twice", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          // Duplicate suppression is an Add-mode concern: Replace would swap the
          // Chip out and back in even if dedupe were broken.
          await latchAdd(user);
          await commitChip(user, "Company", "PMG");

          expect(
            screen.getAllByRole("button", {
              name: "Edit Company filter PMG",
            }),
          ).toHaveLength(1);
        });
      });

      test("removing a chip restores the rows", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          await waitFor(() => {
            expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
          });

          await user.click(
            screen.getByRole("button", { name: "Remove Company PMG" }),
          );

          await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: "Remove Company PMG" }),
          ).toBeNull();
        });
      });

      test("clear all removes every chip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          await latchAdd(user);
          await commitChip(user, "Serial", "SER-3");

          await user.click(screen.getByRole("button", { name: "Clear all" }));

          expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
          expect(
            screen.queryByRole("button", { name: "Clear all" }),
          ).toBeNull();
          await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
        });
      });

      test("a chip value can be edited in place", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          {
            const editor = await openChipEditor(
              user,
              "Edit Company filter PMG",
              "Edit Company filter",
            );

            expectChipEditorFocus(editor, "PMG");

            // The editor stays inside a chip, so the field keeps its frame while the
            // Value is being changed instead of collapsing to a bare input.
            await user.clear(editor);
            await user.type(editor, "PCGS{Enter}");

            await expect(
              screen.findByRole("button", {
                name: "Edit Company filter PCGS",
              }),
            ).resolves.toBeInTheDocument();

            await waitFor(() => {
              expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
            });

            expect(screen.getByText("BBBB")).toBeInTheDocument();
          }
        });
      });

      test("editing a chip to empty removes it", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          await user.click(
            screen.getByRole("button", { name: "Edit Company filter PMG" }),
          );
          {
            const editor = screen.getByLabelText<HTMLInputElement>(
              "Edit Company filter",
            );
            await user.clear(editor);
          }
          await user.keyboard("{Enter}");

          await waitFor(() => {
            expect(
              screen.queryByRole("button", { name: /^Edit Company/ }),
            ).toBeNull();
          });

          await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
        });
      });

      test("an uncommitted draft survives a chip removal", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          await chooseField(user, "Serial");
          await user.type(filterInput("Serial"), "SER");

          await user.click(
            screen.getByRole("button", { name: "Remove Company PMG" }),
          );

          expect(filterInput("Serial")).toHaveValue("SER");
        });
      });

      test("enter on an empty field adds nothing", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await chooseField(user, "Company");
          await user.keyboard("{Enter}");

          expect(
            screen.queryByRole("button", { name: "Clear all" }),
          ).toBeNull();
        });
      });
    },
    registerChipShortcutTests = function registerChipShortcutTests(): void {
      test("hiding a filtered column drops its chips", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          await user.click(screen.getByRole("button", { name: /Columns/ }));
          await user.click(screen.getByRole("checkbox", { name: "Company" }));

          expect(
            screen.queryByRole("button", { name: /^Edit Company/ }),
          ).toBeNull();
          await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
        });
      });

      test("escape above the table clears the chips", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          // Clicking the page chrome above the table leaves focus on <body>.
          await user.click(screen.getByRole("heading", { name: "Test" }));

          expect(document.body).toHaveFocus();

          await user.keyboard("{Escape}");

          expect(
            screen.queryByRole("button", { name: /^Edit Company/ }),
          ).toBeNull();
          await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
        });
      });

      test("escape on a header sort control keeps the chips", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          {
            const sort = screen.getByRole("button", { name: "Denomination" });
            sort.focus();
            await user.keyboard("{Escape}");

            expect(sort).toHaveFocus();
          }

          expect(
            screen.getByRole("button", { name: "Edit Company filter PMG" }),
          ).toBeInTheDocument();
        });
      });

      test("reset view clears the chips", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          await user.click(screen.getByRole("button", { name: "Reset view" }));

          expect(
            screen.queryByRole("button", { name: /^Edit Company/ }),
          ).toBeNull();
          await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
        });
      });

      test("the / key focuses the filter field", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await user.keyboard("/");

          expect(
            screen.getByRole("searchbox", { name: "Filter Catalog" }),
          ).toHaveFocus();
        });
      });

      test("filters are never written to saved table state", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");

          // Filtering alone is not a structural change, so nothing is saved yet.
          expect(
            localStorage.getItem("noteharbor.notesTableState.1"),
          ).toBeNull();

          // A structural change saves the payload, and it still carries no filters.
          await user.click(
            screen.getByRole("button", { name: "Denomination" }),
          );

          await waitFor(() => {
            const savedState = readSavedTableState(1),
              savedKeys = Object.keys(savedState);
            savedKeys.sort(
              (left, right) => Number(left > right) - Number(left < right),
            );

            expect(savedKeys).toStrictEqual([
              "sortDirection",
              "sortKey",
              "visibleColumnKeys",
            ]);
          });

          expect(
            localStorage.getItem("noteharbor.notesTableState.1"),
          ).not.toContain("PMG");
        });
      });

      test("find recomputes when filters change and survives their clear", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await setupFiltersTable();
          await commitChip(user, "Company", "PMG");
          {
            const input = await openFindSearch(user);
            await user.type(input, "SER-");

            await waitFor(() => {
              expect(screen.getByText("1 of 2")).toBeInTheDocument();
            });

            // The chips stay on their line while find holds the field: find is scoped
            // To the current view, and clearing a condition re-runs the query.
            await user.click(screen.getByRole("button", { name: "Clear all" }));

            await waitFor(() => {
              expect(screen.getByText("1 of 3")).toBeInTheDocument();
            });

            expect(input).toHaveValue("SER-");
          }
        });
      });

      test("a saved filter does not come back on a reload", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          localStorage.setItem(
            "noteharbor.notesTableState.1",
            JSON.stringify({
              filters: { grading_company: "PMG" },
              sortDirection: "asc",
              sortKey: "id",
              visibleColumnKeys: ["id", "denomination"],
            }),
          );

          renderTable();

          await screen.findByText("AAAA");

          expect(screen.getByText("BBBB")).toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: /^Edit Company/ }),
          ).toBeNull();
        });
      });
    },
    shell = function shell(): HTMLElement {
      return requireElement(
        document.querySelector<HTMLElement>(".table-shell"),
        "table shell",
      );
    },
    // The chips start on the filter field's own line and take a line of their
    // Own only when that line cannot hold them. The rail's trailing cluster
    // Decides how much room is left, so both tests state its measured width.
    mockRailWidths = function mockRailWidths(
      railWidth: number,
      actionsWidth: number,
    ): void {
      rectMock.mockImplementation(function boundingRect(
        this: LockedHTMLElement,
      ) {
        let width = railWidth;
        if (this.classList.contains("table-rail-actions")) {
          width = actionsWidth;
        }

        return {
          bottom: 600,
          height: 600,
          left: 0,
          right: width,
          toJSON: (): Readonly<Record<string, never>> => ({}),
          top: 0,
          width,
          x: 0,
          y: 0,
        };
      });
    },
    rail = function rail(): HTMLElement {
      return requireElement(
        shell().querySelector<HTMLElement>(".table-rail"),
        "table rail",
      );
    },
    expectRailControls = function expectRailControls(): void {
      expect(
        within(rail()).getByRole("searchbox", { name: "Filter Catalog" }),
      ).toBeInTheDocument();
      expect(
        within(rail()).getByRole("button", { name: "Columns" }),
      ).toBeInTheDocument();
      expect(
        within(rail()).getByRole("button", { name: "Add note" }),
      ).toBeInTheDocument();
    },
    expectChipsShareFieldLine = function expectChipsShareFieldLine(): void {
      const chips = filterChips(),
        field = requireElement(
          rail().querySelector<HTMLElement>(".table-search--scoped"),
          "filter field",
        );

      expect(
        field.compareDocumentPosition(chips) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).not.toBe(0);
      expect(chips.nextElementSibling).toHaveClass("table-rail-actions");
    };

  describe("notes table filter chips", () => {
    registerFieldMenuChipTests();
    registerTagAndRangeChipTests();
    registerChipRemovalTests();
    registerChipShortcutTests();
  });

  // Replace is the default commit mode: a value clears every existing chip and
  // Commits only the new one. Shift+Enter or a click on the field's mode control
  // Latches Add without committing.
  describe("notes table filter commit mode", () => {
    const numberedNotes = [
        note(1, {
          catalog_number: "22",
          denomination: "AAAA",
          grading_company: "PMG",
        }),
        note(2, {
          catalog_number: "23",
          denomination: "BBBB",
          grading_company: "PCGS",
        }),
        note(THIRD_NOTE_ID, {
          catalog_number: "24",
          denomination: "CCCC",
          grading_company: "PMG",
        }),
      ],
      registerReplaceModeTests = function registerReplaceModeTests(): void {
        test("replace swaps the field's earlier chip", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await commitChip(user, "Catalog", "22");

            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 22" }),
            ).toBeInTheDocument();

            await commitChip(user, "Catalog", "23");

            expect(
              screen.queryByRole("button", { name: "Edit Catalog filter 22" }),
            ).toBeNull();
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 23" }),
            ).toBeInTheDocument();

            await waitFor(() => {
              expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
            });

            expect(screen.getByText("BBBB")).toBeInTheDocument();
          });
        });

        test("replace clears another field's chips too", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await commitChip(user, "Company", "PMG");
            await commitChip(user, "Catalog", "22");
            await commitChip(user, "Catalog", "23");

            expect(
              screen.queryByRole("button", { name: "Edit Company filter PMG" }),
            ).toBeNull();
            expect(
              screen.queryByRole("button", { name: "Edit Catalog filter 22" }),
            ).toBeNull();
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 23" }),
            ).toBeInTheDocument();
            expect(screen.queryByText("and")).toBeNull();
          });
        });

        test("one Replace commit may still carry an OR run", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await commitChip(user, "Catalog", "22");
            await commitChip(user, "Catalog", "23,24");

            expect(
              screen.queryByRole("button", { name: "Edit Catalog filter 22" }),
            ).toBeNull();
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 23" }),
            ).toBeInTheDocument();
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 24" }),
            ).toBeInTheDocument();
            expect(screen.getByText("or")).toBeInTheDocument();
          });
        });

        test("a later value replaces an expanded range", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await commitChip(user, "Catalog", "22-24");
            await commitChip(user, "Catalog", "23");

            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 23" }),
            ).toBeInTheDocument();
            expect(
              screen.queryByRole("button", { name: "Edit Catalog filter 22" }),
            ).toBeNull();
            expect(
              screen.queryByRole("button", { name: "Edit Catalog filter 24" }),
            ).toBeNull();
          });
        });

        test("a negated value replaces the earlier chip", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await commitChip(user, "Company", "PMG");
            await commitChip(user, "Company", "!PCGS");

            expect(
              screen.queryByRole("button", { name: "Edit Company filter PMG" }),
            ).toBeNull();
            expect(
              screen
                .getByRole("button", { name: "Edit Company filter PCGS" })
                .closest(".table-filter-chip"),
            ).toHaveClass("table-filter-chip--negated");
          });
        });

        test("shift+Enter flips to Add, keeps the draft and does not commit", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await commitChip(user, "Catalog", "22");
            await typeFilterDraft(user, "Catalog", "23");

            await user.keyboard("{Shift>}{Enter}{/Shift}");

            // Nothing committed: the draft is intact and the hint names Add now.
            expectCatalogDraftFlippedToAdd();
            await user.keyboard("{Enter}");

            // Add was latched: the first chip survives the second commit.
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 22" }),
            ).toBeInTheDocument();
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 23" }),
            ).toBeInTheDocument();
          });
        });

        test("shift+Enter with the tag list open flips instead of committing", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: tagNotes });
            const user = await setupFiltersTable();
            await typeFilterDraft(user, "Tags", "2");
            await user.keyboard("{ArrowDown}");

            // A highlighted suggestion is waiting for a plain Enter.
            await user.keyboard("{Shift>}{Enter}{/Shift}");

            expect(filterInput("Tags")).toHaveValue("2");

            expectTagListFlippedToAdd();
          });
        });

        test("a click on the mode control keeps the tag list open", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: tagNotes });
            const user = await setupFiltersTable();
            await typeFilterDraft(user, "Tags", "2");

            expect(
              screen.getByRole("listbox", { name: "Tag suggestions" }),
            ).toBeInTheDocument();

            await user.click(filterModeButton("Add"));

            expect(
              screen.getByRole("listbox", { name: "Tag suggestions" }),
            ).toBeInTheDocument();
            expect(filterInput("Tags")).toHaveValue("2");
            expect(filterInput("Tags")).toHaveFocus();
            expect(filterModeButton("Replace")).toBeInTheDocument();
          });
        });
      },
      registerModeLatchTests = function registerModeLatchTests(): void {
        test("clicking the mode control flips, keeps the draft and returns focus", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await typeFilterDraft(user, "Catalog", "23");

            await user.click(filterModeButton("Add"));

            expectModeFlipKeepsCatalogDraft();
            await user.keyboard("{Enter}");

            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 23" }),
            ).toBeInTheDocument();
          });
        });

        test("a tag suggestion pick follows Replace", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: tagNotes });
            const user = await setupFiltersTable();
            await selectTagSuggestion(user, "2 digits");

            expect(
              screen.getByRole("button", { name: "Edit Tags filter 2 digits" }),
            ).toBeInTheDocument();

            await pickTagSuggestionAfterTyping(user, "BNR", "BNR: 298b");

            expect(
              screen.queryByRole("button", {
                name: "Edit Tags filter 2 digits",
              }),
            ).toBeNull();
            expect(
              screen.getByRole("button", {
                name: "Edit Tags filter BNR: 298b",
              }),
            ).toBeInTheDocument();
          });
        });

        test("a refused range keeps the draft, the chips and the latched mode", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
            const user = await setupFiltersTable();
            await commitChip(user, "Catalog", "22");
            await latchAdd(user);
            await user.type(filterInput("Catalog"), "1-500{Enter}");

            expectRefusedRangeKeepsCatalog22();

            // Add survived the refusal: the next commit keeps the first chip.
            await replaceFilterDraft(user, "23{Enter}");

            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 22" }),
            ).toBeInTheDocument();
            expect(
              screen.getByRole("button", { name: "Edit Catalog filter 23" }),
            ).toBeInTheDocument();
          });
        });

        test("hiding a filtered column drops its chips and keeps the mode", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = await setupFiltersTable();
            await user.click(filterInput("Catalog"));
            await latchAdd(user);
            await commitChip(user, "Company", "PMG");

            await user.click(screen.getByRole("button", { name: /Columns/ }));
            await user.click(screen.getByRole("checkbox", { name: "Company" }));

            expect(
              screen.queryByRole("button", { name: /^Edit Company/ }),
            ).toBeNull();
            expect(filterModeButton("Replace")).toBeInTheDocument();
          });
        });

        test("the latched mode survives a remount", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const { unmount } = renderTable(),
              user = userEvent.setup();

            await screen.findByText("AAAA");
            await user.click(filterModeButton("Add"));

            expect(filterModeButton("Replace")).toBeInTheDocument();

            unmount();
            renderTable();
            await screen.findByText("AAAA");

            expect(filterModeButton("Replace")).toBeInTheDocument();
          });
        });

        test("the mode control flips from the keyboard and returns focus", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = await setupFiltersTable();
            await user.click(filterInput("Catalog"));
            await user.tab();

            expect(filterModeButton("Add")).toHaveFocus();

            await user.keyboard("{Enter}");

            expectModeControlAndInputFocus("Replace");
            await tabToModeControl(user, "Replace");
            await user.keyboard(" ");

            expectModeControlAndInputFocus("Add");
          });
        });

        test("at rest the mode control leads the / keycap", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            renderTable();
            await screen.findByText("AAAA");

            const field = requireElement(
                document.querySelector<HTMLElement>(".table-search--scoped"),
                "filter field",
              ),
              button = filterModeButton("Add"),
              keycap = requireElement(
                field.querySelector<HTMLElement>(".table-search-hint"),
                "filter keycap",
              );

            expect(button).toHaveTextContent("replace");
            expect(button).toHaveAttribute(
              "title",
              "Click or Shift+Enter to switch to Add",
            );
            expect(keycap).toHaveTextContent("/");
            expect([...field.children].indexOf(button)).toBeLessThan(
              [...field.children].indexOf(keycap),
            );
          });
        });

        test("typing names the commit and the flip key beside it", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = await setupFiltersTable();
            await user.type(filterInput("Catalog"), "22");

            {
              const hint = requireElement(
                document.querySelector<HTMLElement>(".table-filter-enter"),
                "commit hint",
              );

              expect(hint).toHaveTextContent("⏎");

              expectTypingCommitHint(hint);
              expectTypingCommitHintKeycapsAndButton(hint);
            }
          });
        });
      };

    registerReplaceModeTests();
    registerModeLatchTests();
  });

  describe("notes table filter hint", () => {
    const replaceHint = "New values replace every filter";
    {
      const addHint =
        "Pick a field, type, press ⏎. Same field ORs, different fields AND.";

      test("the idle rail states the Replace default beside the field", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderTable();
          await screen.findByText("AAAA");

          const hint = requireElement(filterHint(), "filter hint"),
            rail = document.querySelector(".table-rail");

          expect(hint).toHaveTextContent(replaceHint);
          expect(rail).toContainElement(hint);
          expect(hint).toHaveClass("table-filter-hint");
          // The Replace sentence names no key: the field's own hint carries ⏎.
          expect(hint.querySelector("kbd")).toBeNull();
          expect(
            screen.queryByRole("button", { name: "How filters combine" }),
          ).toBeNull();
        });
      });

      test("add mode restores the OR/AND sentence", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderTable();
          const user = userEvent.setup();

          await screen.findByText("AAAA");
          await user.click(filterModeButton("Add"));

          expect(filterHint()).toHaveTextContent(addHint);
          expect(
            requireElement(filterHint(), "filter hint").querySelector("kbd"),
          ).toHaveTextContent("⏎");
        });
      });

      test("the first chip takes the hint's slot, and Clear all puts it back", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderTable();
          const user = userEvent.setup();

          await screen.findByText("AAAA");
          await commitChip(user, "Company", "PMG");

          expect(filterHint()).toBeNull();
          expect(
            screen.getByRole("button", { name: "Edit Company filter PMG" }),
          ).toBeInTheDocument();

          await user.click(screen.getByRole("button", { name: "Clear all" }));

          await waitFor(() => {
            expect(filterHint()).toHaveTextContent(replaceHint);
          });

          expect(document.querySelector(".table-filter-chips")).toBeNull();
        });
      });
    }
  });

  // The filters describe only the table, so they live on the card instead of a
  // Toolbar band above it: inside `.table-shell` and ahead of the scrollport, so
  // They never pan with the columns and never scroll away with the rows.
  describe("notes table filter rail", () => {
    test("the filter bar is the card's rail, above the rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();
        await screen.findByText("AAAA");

        const children = [...shell().children],
          viewportIndex = children.findIndex((child: LockedElement) =>
            child.classList.contains("table-viewport"),
          );

        expect(children[0]).toHaveClass("table-focus-anchor");
        expect(children.indexOf(rail())).toBeGreaterThan(0);
        expect(children.indexOf(rail())).toBeLessThan(viewportIndex);

        expectRailControls();

        // The old band above the card is gone, not merely emptied.
        expect(
          document.querySelector(".toolbar-row--table-controls"),
        ).toBeNull();
      });
    });

    test("a committed filter adds its chips to the rail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await setupFiltersTable();
        await commitChip(user, "Company", "PMG");

        expect(
          within(rail()).getByRole("button", {
            name: "Edit Company filter PMG",
          }),
        ).toBeInTheDocument();
        expect(rail()).toContainElement(
          document.querySelector(".table-filter-chips"),
        );
      });
    });

    test("the count chip carries the conditions the line cannot show", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // A narrow card forces the plan to hide the last condition.
        rectMock.mockReturnValue({
          bottom: 600,
          height: 600,
          left: 0,
          right: 320,
          toJSON: () => ({}),
          top: 0,
          width: 320,
          x: 0,
          y: 0,
        });
        const user = await setupFiltersTable();
        await commitChip(user, "Company", "PMG");
        await commitAddChip(user, "Serial", "SER-1");
        await commitChip(user, "Denomination", "100");

        {
          const more = await screen.findByRole("button", {
            name: /^\+\d+ more filters?$/,
          });

          expect(more.textContent).toMatch(/^\+\d+$/);

          // The hidden chip is not on the line; it lives in the count's panel.
          expectHiddenDenominationFilter();
          await expectDenominationFilterInMorePanel(user, more);
        }
      });
    });

    test("the chips share the field's line while they fit beside it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // 1200 − 20 of padding − 400 of field − 200 of controls − two 12px gaps
        // Leaves 556px: one short unit fits with its Clear all.
        mockRailWidths(WIDE_RAIL_WIDTH, WIDE_ACTIONS_WIDTH);
        const user = await setupFiltersTable();
        await commitChip(user, "Catalog", "Fr. 2300");

        expect(rail()).not.toHaveClass("table-rail--chips-own-line");

        // Same line as the field, before the trailing cluster in the DOM.
        expectChipsShareFieldLine();
      });
    });

    test("a lone chip stays on the line even when it truncates", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // 900 − 20 − 400 of field − 380 of controls − the gaps leaves 76px. A
        // Single condition never needs a count, so it has nothing to gain from
        // Moving down: it stays and truncates.
        mockRailWidths(MEDIUM_RAIL_WIDTH, MEDIUM_ACTIONS_WIDTH);
        const user = await setupFiltersTable();
        await commitChip(user, "Catalog", "Fr. 2300");

        expect(rail()).not.toHaveClass("table-rail--chips-own-line");
      });
    });

    test("a second chip that would need a +N sends the whole row down", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // The 76px gap is enough for one chip, not two: the inline line would need
        // A `+1`, and a count belongs to a row with room to name what it hides.
        // The chips move down; the long row holds both, so no count is needed
        // There either.
        mockRailWidths(MEDIUM_RAIL_WIDTH, MEDIUM_ACTIONS_WIDTH);
        const user = await setupFiltersTable();
        await commitChip(user, "Catalog", "Fr. 2300");
        await commitAddChip(user, "Serial", "SER-1");

        expect(rail()).toHaveClass("table-rail--chips-own-line");

        // The full row holds both, so there is no count to show: `+N` is only a
        // Row problem, never the reason for moving down.
        expectBothChipsWithoutCount();
      });
    });

    test("the row drops when the field's line has no room at all", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // 640 − 20 − 400 of field − 260 of controls − the gaps leaves nothing, so
        // The chips take the full 620px row whatever they hold.
        mockRailWidths(NARROW_RAIL_WIDTH, NARROW_ACTIONS_WIDTH);
        const user = await setupFiltersTable();
        await commitChip(user, "Catalog", "Fr. 2300");

        {
          const chips = filterChips();

          expect(rail()).toHaveClass("table-rail--chips-own-line");
          expect(
            within(chips).getByRole("button", { name: "Clear all" }),
          ).toBeInTheDocument();
        }
      });
    });

    test("the count appears on the own row only when that row is full too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // Same zero-room rail, 620px of row. Five short filters need more than it
        // Has, so the row keeps what fits and names the rest in `+N`.
        mockRailWidths(NARROW_RAIL_WIDTH, NARROW_ACTIONS_WIDTH);
        const user = await setupFiltersTable();
        await commitChip(user, "Catalog", "Fr. 2300");
        await commitAddChip(user, "Serial", "SER-1");
        await commitChip(user, "Company", "PMG");
        await commitChip(user, "Denomination", "100");
        await commitChip(user, "Grade", "66");

        expect(rail()).toHaveClass("table-rail--chips-own-line");

        // The line keeps whole units only; the hidden ones live in the count.
        expectWrappedRowShowsMoreFilters();
      });
    });
  });

  // The chips are the filter field's own continuation: Tab reaches them before
  // It reaches the rail's trailing cluster, and Shift+Tab walks back the same
  // Way. Only the DOM order decides this, so the assertions are plain tabs.
  describe("notes table filter bar tab order", () => {
    test("tab leaves the field for the mode control, then Add note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await setupFiltersTable();
        await user.click(filterInput("Catalog"));

        expect(filterInput("Catalog")).toHaveFocus();

        // The mode control is the field's own trailing hint, so it is the next
        // Stop; the idle rail sentence is prose, not a stop.
        await user.tab();

        expect(filterModeButton("Add")).toHaveFocus();

        await user.tab();

        expect(addNoteButton()).toHaveFocus();
      });
    });

    test("tab walks the chips before Add note, Find, Reset view and Columns", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await setupFiltersTable();
        await commitChip(user, "Company", "PMG");
        await commitAddChip(user, "Serial", "SER-3");

        {
          const firstValue = screen.getByRole("button", {
              name: "Edit Company filter PMG",
            }),
            firstRemove = screen.getByRole("button", {
              name: "Remove Company PMG",
            }),
            secondValue = screen.getByRole("button", {
              name: "Edit Serial filter SER-3",
            }),
            secondRemove = screen.getByRole("button", {
              name: "Remove Serial SER-3",
            }),
            clearAll = screen.getByRole("button", { name: "Clear all" }),
            resetView = screen.getByRole("button", { name: "Reset view" });

          await user.click(filterInput("Serial"));
          await user.tab();

          // The setup latched Add, so the next flip targets Replace.
          expect(filterModeButton("Replace")).toHaveFocus();

          await expectTabOrder(user, [
            firstValue,
            firstRemove,
            secondValue,
            secondRemove,
            clearAll,
            addNoteButton(),
            screen.getByRole("button", { name: "Find in this view" }),
            resetView,
            columnsButton(),
          ]);
        }
      });
    });

    test("shift+Tab walks the chips back to the filter field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await setupFiltersTable();
        await commitChip(user, "Company", "PMG");

        {
          const clearAll = screen.getByRole("button", { name: "Clear all" }),
            firstValue = screen.getByRole("button", {
              name: "Edit Company filter PMG",
            }),
            firstRemove = screen.getByRole("button", {
              name: "Remove Company PMG",
            });

          columnsButton().focus();
          await user.tab({ shift: true });

          expect(
            screen.getByRole("button", { name: "Reset view" }),
          ).toHaveFocus();

          await expectShiftTabOrder(user, [
            screen.getByRole("button", { name: "Find in this view" }),
            addNoteButton(),
            clearAll,
            firstRemove,
            firstValue,
            filterModeButton("Add"),
            filterInput("Company"),
          ]);
        }
      });
    });
  });
}
