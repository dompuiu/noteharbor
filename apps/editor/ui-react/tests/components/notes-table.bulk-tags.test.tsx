import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { makeCollection, makeNote, makeTag } = fixturesModule,
  { getNotes, getTags, updateNotesTags } = apiModule;

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const ROW_HEIGHT = 43,
  notesState = { notes: [] as DomainTypes.Note[] },
  TAG_ID_STRIDE = 10,
  ADDED_TAG_ID_STRIDE = 100,
  CANVAS_CHAR_WIDTH = 7,
  THIRD_NOTE_ID = 3,
  collections = [
    makeCollection({ id: 1, name: "Test" }),
    makeCollection({ id: 2, name: "Other" }),
  ],
  measureText = function measureText(text: string): {
    readonly width: number;
  } {
    return {
      width: text.length * CANVAS_CHAR_WIDTH,
    };
  },
  note = function note(
    id: number,
    denomination: string,
    tags: readonly string[] = [],
  ): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
      tags: tags.map((name, index) =>
        makeTag({ id: id * TAG_ID_STRIDE + index, name }),
      ),
    });
  },
  isCanvasRenderingContext = function isCanvasRenderingContext(
    value: unknown,
  ): value is CanvasRenderingContext2D {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "measureText" in value
    );
  },
  mockTextMetrics = function mockTextMetrics(): void {
    const context = {
      font: "",
      measureText,
    };
    if (!isCanvasRenderingContext(context)) {
      throw new TypeError("Expected a canvas rendering context");
    }
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context,
    );
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    mockTextMetrics();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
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

    notesState.notes = [
      note(1, "AAAA", ["Hoard", "Silver"]),
      note(2, "BBBB", ["Hoard"]),
      note(THIRD_NOTE_ID, "CCCC", ["For sale", "Hoard"]),
    ];

    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: [...notesState.notes],
      };
      return returnValue;
    });
    vi.mocked(getTags).mockResolvedValue({
      tags: [
        { id: 10, name: "Gold" },
        { id: 11, name: "Hoard" },
      ],
    });
    vi.mocked(updateNotesTags).mockImplementation(
      async ({ add, noteIds: ids, remove }) => {
        await Promise.resolve();
        const removeKeys = new Set(remove.map((name) => name.toLowerCase()));

        notesState.notes = notesState.notes.map((entry) => {
          if (!ids.includes(entry.id)) {
            return entry;
          }

          const kept = entry.tags.filter(
              (tag) => !removeKeys.has(tag.name.toLowerCase()),
            ),
            keptKeys = new Set(kept.map((tag) => tag.name.toLowerCase())),
            added = add
              .filter((name) => !keptKeys.has(name.toLowerCase()))
              .map((name, index) => {
                const returnValue = {
                  id: entry.id * ADDED_TAG_ID_STRIDE + index,
                  name,
                };
                return returnValue;
              });

          return { ...entry, tags: [...kept, ...added] };
        });

        return {
          notes: ids.flatMap((id) =>
            notesState.notes.filter((entry) => entry.id === id),
          ),
        };
      },
    );
  },
  tagNames = function tagNames(note: DomainTypes.Note): readonly string[] {
    return note.tags.map((tag) => tag.name);
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NotesTable
          collection={collections[0]}
          collectionId={1}
          collections={collections}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  selectRows = async function selectRows(
    user: UserEvent,
    denominations: readonly string[],
  ): Promise<void> {
    await screen.findByText(denominations[0]);

    for (const denomination of denominations) {
      await user.click(
        screen.getByRole("checkbox", { name: `Select ${denomination}` }),
      );
    }
  },
  openTagsPanel = async function openTagsPanel(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(screen.getByRole("button", { name: "Tags…" }));
    return screen.findByRole("dialog", { name: "Tags" });
  },
  tagRow = function tagRow(
    panel: LockedHTMLElement,
    name: string,
  ): HTMLElement {
    const row = within(domTypeGuards.requireHTMLElement(panel))
      .getByRole("button", {
        name: `Remove ${name} from the selected notes`,
      })
      .closest<HTMLElement>("li");

    if (!row) {
      throw new Error(`missing tag row: ${name}`);
    }

    return row;
  },
  addTagThroughInput = async function addTagThroughInput(
    user: UserEvent,
    input: LockedHTMLElement,
  ): Promise<void> {
    await user.type(domTypeGuards.requireElement(input), "Hoard");
    await user.keyboard("{Enter}");
  },
  selectNotesAndExpectTagsBar = async function selectNotesAndExpectTagsBar(
    user: UserEvent,
  ): Promise<void> {
    await selectRows(user, ["AAAA"]);
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      labels = within(bar)
        .getAllByRole("button")
        .map(
          (button: LockedHTMLElement) =>
            button.getAttribute("aria-label") ?? button.textContent,
        ),
      tagsButton = within(bar).getByRole("button", { name: "Tags…" });

    expect(labels).toStrictEqual([
      "Move 1 selected note up",
      "Move 1 selected note down",
      "Move to…",
      "Tags…",
      "Ownership…",
      "Delete",
      "Clear selection",
    ]);
    expect(tagsButton).toHaveAttribute("aria-haspopup", "dialog");
    expect(tagsButton).toHaveAttribute("aria-expanded", "false");
  },
  expectCoverageCountsForAllNotesSelection =
    function expectCoverageCountsForAllNotesSelection(
      panel: LockedHTMLElement,
    ): void {
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText(
          "3 selected notes · staged changes apply together",
        ),
      ).toBeInTheDocument();

      const hoard = tagRow(panel, "Hoard");

      expect(hoard).toHaveTextContent("Hoard");
      expect(hoard).toHaveTextContent("3/3");
      expect(within(hoard).getByText("3/3")).toHaveClass("is-all");
      expect(tagRow(panel, "Silver")).toHaveTextContent("1/3");
    },
  expectForSaleCoverage = function expectForSaleCoverage(
    panel: LockedHTMLElement,
  ): void {
    expect(tagRow(panel, "For sale")).toHaveTextContent("1/3");
  },
  expectTagSuggestionsOpenWithCoverage =
    async function expectTagSuggestionsOpenWithCoverage(
      user: UserEvent,
      panel: LockedHTMLElement,
    ): Promise<void> {
      {
        const input = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
          "combobox",
          {
            name: "Add a tag",
          },
        );

        expect(input).toHaveFocus();
      }

      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).not.toBeInTheDocument();

      await user.click(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Show tag suggestions",
        }),
      );
      const silverOption = await screen.findByRole("option", {
        name: /Silver/,
      });

      expect(silverOption).toHaveTextContent("1/3");
      await expect(
        screen.findByRole("option", { name: /Gold/ }),
      ).resolves.toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Show tag suggestions",
        }),
      ).toHaveAttribute("aria-expanded", "true");
    },
  stageHoardAndSwitchToRemoval = async function stageHoardAndSwitchToRemoval(
    user: UserEvent,
    panel: LockedHTMLElement,
    input: LockedHTMLElement,
  ): Promise<void> {
    await addTagThroughInput(user, input);

    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByText("Hoard", {
        selector: ".table-filter-chip-value",
      }),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Apply to 1 note",
      }),
    ).toBeEnabled();

    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Remove Hoard from the selected notes",
      }),
    );

    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Undo removal of Hoard",
      }),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).queryByText("Hoard", {
        selector: ".table-filter-chip-value",
      }),
    ).not.toBeInTheDocument();

    await addTagThroughInput(user, input);

    expect(
      within(domTypeGuards.requireHTMLElement(panel)).queryByRole("button", {
        name: "Undo removal of Hoard",
      }),
    ).not.toBeInTheDocument();

    await user.type(domTypeGuards.requireElement(input), "Brand New");
  },
  stageRemovalAndGold = async function stageRemovalAndGold(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Remove Silver from the selected notes",
      }),
    );
    const input = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
      "combobox",
      {
        name: "Add a tag",
      },
    );
    await user.type(input, "Gold");
    await user.keyboard("{Enter}");
  },
  expectBulkTagsApplied = async function expectBulkTagsApplied(
    container: LockedHTMLElement,
  ): Promise<void> {
    await expect(
      screen.findByText("Tags updated on 2 notes"),
    ).resolves.toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Tags" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select AAAA" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Select CCCC" })).toBeChecked();

    await waitFor(() => {
      const row = [
        ...container.querySelectorAll(":scope tbody tr.table-row-link"),
      ].find((entry: LockedElement) => entry.textContent.includes("AAAA"));

      expect(row).toBeDefined();

      if (!row) {
        throw new Error("missing AAAA row");
      }

      expect(row.textContent).toContain("Gold");
      expect(row.textContent).not.toContain("Silver");
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Tags…" })).toHaveFocus();
    });
  },
  stageFailedApply = async function stageFailedApply(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Remove Silver from the selected notes",
      }),
    );
    const input = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
      "combobox",
      {
        name: "Add a tag",
      },
    );
    await user.type(input, "Gold");
    await user.keyboard("{Enter}");
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Apply to 1 note",
      }),
    );
  },
  expectFailedApplyKeepsStagedState =
    function expectFailedApplyKeepsStagedState(panel: LockedHTMLElement): void {
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText(
          "Tags could not be saved.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText("Gold", {
          selector: ".table-filter-chip-value",
        }),
      ).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Undo removal of Silver",
        }),
      ).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Apply to 1 note",
        }),
      ).toBeEnabled();
    },
  openClearAllTagConfirmation = async function openClearAllTagConfirmation(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<HTMLElement> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Clear all tags…",
      }),
    );
    return screen.findByRole("dialog", {
      name: "Remove all tags from 2 notes?",
    });
  },
  cancelClearAllAndReopen = async function cancelClearAllAndReopen(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    const confirm = await openClearAllTagConfirmation(user, panel);
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));

    expect(updateNotesTags).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();

    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Clear all tags…",
      }),
    );
  },
  expectClearAllPayloadAndToast =
    async function expectClearAllPayloadAndToast(): Promise<void> {
      const [[{ add, noteIds, remove }]] =
        vi.mocked(updateNotesTags).mock.calls;

      expect(noteIds).toStrictEqual([1, 2]);
      expect(add).toStrictEqual([]);
      expect(remove).toStrictEqual(["Hoard", "Silver"]);
      await expect(
        screen.findByText("Tags updated on 2 notes"),
      ).resolves.toBeInTheDocument();
    },
  expectSuggestionListDismissedFirst =
    async function expectSuggestionListDismissedFirst(
      user: UserEvent,
      panel: LockedHTMLElement,
    ): Promise<void> {
      await user.click(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Show tag suggestions",
        }),
      );

      await expect(
        screen.findByRole("listbox", { name: "Tag suggestions" }),
      ).resolves.toBeInTheDocument();

      await user.keyboard("{Escape}");
      // The first Escape belongs to the open list: the panel and its focus stay.

      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("combobox", {
          name: "Add a tag",
        }),
      ).toHaveFocus();
    },
  expectKeyboardStagesAndUnstagesTag =
    async function expectKeyboardStagesAndUnstagesTag(
      user: UserEvent,
      panel: LockedHTMLElement,
      input: LockedHTMLElement,
    ): Promise<void> {
      expect(input).toHaveFocus();
      // Type, move through the suggestions, stage with Enter, un-stage with
      // Backspace on the empty input.

      await user.type(domTypeGuards.requireElement(input), "Go");
      await user.keyboard("{ArrowDown}{Enter}");

      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText("Gold", {
          selector: ".table-filter-chip-value",
        }),
      ).toBeInTheDocument();

      await user.type(domTypeGuards.requireElement(input), "{Backspace}");

      expect(
        within(domTypeGuards.requireHTMLElement(panel)).queryByText("Gold", {
          selector: ".table-filter-chip-value",
        }),
      ).not.toBeInTheDocument();
      // Stage again so Apply is focusable, then prove focus wraps.

      await user.type(domTypeGuards.requireElement(input), "Gold");
      await user.keyboard("{Enter}");
    },
  expectFocusTrapsInsidePanel = function expectFocusTrapsInsidePanel(
    panel: LockedHTMLElement,
  ): void {
    const apply = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
      "button",
      {
        name: "Apply to 1 note",
      },
    );
    apply.focus();
    fireEvent.keyDown(apply, { key: "Tab" });
    {
      const close = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
        "button",
        { name: "Close" },
      );

      expect(close).toHaveFocus();

      fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    }

    expect(apply).toHaveFocus();
  },
  escapeAndExpectTagsPanelClosed =
    async function escapeAndExpectTagsPanelClosed(
      user: UserEvent,
    ): Promise<void> {
      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("dialog", { name: "Tags" }),
      ).not.toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Tags…" })).toHaveFocus();
      });
    },
  openPanelAndStageGold = async function openPanelAndStageGold(
    user: UserEvent,
  ): Promise<HTMLElement> {
    const panel = await openTagsPanel(user);
    await user.type(
      within(panel).getByRole("combobox", { name: "Add a tag" }),
      "Gold",
    );
    await user.keyboard("{Enter}");

    expect(
      within(panel).getByText("Gold", { selector: ".table-filter-chip-value" }),
    ).toBeInTheDocument();

    return panel;
  },
  expectFallbackTagsWithoutVocabulary =
    async function expectFallbackTagsWithoutVocabulary(
      panel: LockedHTMLElement,
    ): Promise<void> {
      await expect(
        within(domTypeGuards.requireHTMLElement(panel)).findByText(
          /Suggestions unavailable/,
        ),
      ).resolves.toBeInTheDocument();
      expect(tagRow(panel, "Hoard")).toHaveTextContent("1/1");
      expect(tagRow(panel, "Silver")).toHaveTextContent("1/1");
    },
  registerBulkTagsGroup1 = function registerBulkTagsGroup1(): void {
    test("tags… appears only with a selection, between Move to… and Delete", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { unmount } = renderTable();

        await screen.findByText("AAAA");

        expect(
          screen.queryByRole("button", { name: "Tags…" }),
        ).not.toBeInTheDocument();

        await selectNotesAndExpectTagsBar(user);
        unmount();
      });
    });

    test("the panel centres over the selection bar, not its Tags button", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await selectRows(user, ["AAAA"]);

        {
          const bar = screen.getByRole("region", { name: "Selection actions" });
          vi.spyOn(bar, "getBoundingClientRect").mockReturnValue({
            bottom: 540,
            height: 40,
            left: 100,
            right: 700,
            toJSON: () => ({}),
            top: 500,
            width: 600,
            x: 100,
            y: 500,
          });
        }

        {
          const panel = await openTagsPanel(user);

          // A 600px bar at x=100 has its centre at 400; the 440px panel starts at
          // 180. Centring on the 1000px-wide Tags button would put it at 280.
          expect(panel).toHaveStyle({ left: "180px" });
        }
      });
    });

    test("shows coverage counts and the all-notes pill", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await selectRows(user, ["AAAA", "BBBB", "CCCC"]);

        {
          const panel = await openTagsPanel(user);

          expectCoverageCountsForAllNotesSelection(panel);
          expectForSaleCoverage(panel);
          await expectTagSuggestionsOpenWithCoverage(user, panel);
        }
      });
    });

    test("stages adds and removes, keeps them mutually exclusive, and disables Apply until one exists", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await selectRows(user, ["AAAA"]);

        {
          const panel = await openTagsPanel(user),
            apply = within(panel).getByRole("button", {
              name: "Apply to 1 note",
            }),
            input = within(panel).getByRole("combobox", {
              name: "Add a tag",
            });

          expect(apply).toBeDisabled();

          await stageHoardAndSwitchToRemoval(user, panel, input);
          await user.click(
            await screen.findByRole("option", {
              name: /\+ Create “Brand New”/,
            }),
          );

          expect(
            within(panel).getByText("Brand New", {
              selector: ".table-filter-chip-value",
            }),
          ).toBeInTheDocument();
        }
      });
    });

    test("apply sends one request with the selection's ids and both lists, refetches, keeps the selection and toasts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();
        await selectRows(user, ["AAAA", "CCCC"]);

        {
          const panel = await openTagsPanel(user);

          await stageRemovalAndGold(user, panel);
          await user.click(
            within(panel).getByRole("button", { name: "Apply to 2 notes" }),
          );
        }

        await waitFor(() => {
          expect(updateNotesTags).toHaveBeenCalledTimes(1);
        });

        expect(updateNotesTags).toHaveBeenCalledWith({
          add: ["Gold"],
          collectionId: 1,
          noteIds: [1, THIRD_NOTE_ID],
          remove: ["Silver"],
        });

        await expectBulkTagsApplied(container);
      });
    });

    test("a failed Apply keeps the panel and its staged lists with an inline error", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        vi.mocked(updateNotesTags).mockRejectedValueOnce(
          new Error("Tags could not be saved."),
        );
        renderTable();
        await selectRows(user, ["AAAA"]);

        {
          const panel = await openTagsPanel(user);

          await stageFailedApply(user, panel);
          expectFailedApplyKeepsStagedState(panel);
        }
      });
    });
  },
  registerBulkTagsGroup2 = function registerBulkTagsGroup2(): void {
    test("clear all tags… asks first and then removes every tag on the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await selectRows(user, ["AAAA", "BBBB"]);

        {
          const panel = await openTagsPanel(user);

          await cancelClearAllAndReopen(user, panel);
        }

        await user.click(
          await screen.findByRole("button", { name: "Remove all tags" }),
        );
        await waitFor(() => {
          expect(updateNotesTags).toHaveBeenCalledTimes(1);
        });
        await expectClearAllPayloadAndToast();
      });
    });

    test("escape dismisses the suggestion list before the panel", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await selectRows(user, ["AAAA"]);

        {
          const panel = await openTagsPanel(user);

          await expectSuggestionListDismissedFirst(user, panel);
        }

        await escapeAndExpectTagsPanelClosed(user);
      });
    });

    test("escape closes and restores focus, Tab stays inside the panel, and the keyboard stages and un-stages", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await selectRows(user, ["AAAA"]);

        {
          const panel = await openTagsPanel(user),
            input = within(panel).getByRole("combobox", { name: "Add a tag" });

          await expectKeyboardStagesAndUnstagesTag(user, panel, input);
          expectFocusTrapsInsidePanel(panel);
        }

        await escapeAndExpectTagsPanelClosed(user);
      });
    });

    test("a selection change closes the panel and discards its staged set", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await selectRows(user, ["AAAA"]);

        let panel = await openPanelAndStageGold(user);

        await user.click(screen.getByRole("checkbox", { name: "Select BBBB" }));

        expect(
          screen.queryByRole("dialog", { name: "Tags" }),
        ).not.toBeInTheDocument();

        panel = await openTagsPanel(user);

        expect(
          within(panel).getByRole("button", { name: "Apply to 2 notes" }),
        ).toBeDisabled();
      });
    });

    test("a failed vocabulary load still shows the selection's own tags", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        vi.mocked(getTags).mockRejectedValueOnce(new Error("offline"));
        renderTable();
        await selectRows(user, ["AAAA"]);

        {
          const panel = await openTagsPanel(user);

          await expectFallbackTagsWithoutVocabulary(panel);
        }

        expect(tagNames(notesState.notes[0])).toStrictEqual([
          "Hoard",
          "Silver",
        ]);
      });
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      reorderNotes: vi.fn(),
      updateNotesTags: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", () => {
  const returnValue = {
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
});

describe("bulk Tag editing from the selection bar", () => {
  registerBulkTagsGroup1();
  registerBulkTagsGroup2();
});
