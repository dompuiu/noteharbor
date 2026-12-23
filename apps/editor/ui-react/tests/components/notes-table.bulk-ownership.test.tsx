import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { makeCollection, makeNote } = fixturesModule,
  { getNotes, updateNotesOwned } = apiModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      reorderNotes: vi.fn(),
      updateNotesOwned: vi.fn(),
      updateNotesTags: vi.fn(),
    },
  };
  return returnValue;
});

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const ROW_HEIGHT = 43,
  CHAR_WIDTH_PX = 7,
  THIRD_NOTE_ID = 3,
  SELECTED_NOTE_COUNT = 3,
  notesDatabase: { notes: DomainTypes.Note[] } = { notes: [] },
  collections = [
    makeCollection({ id: 1, name: "Test" }),
    makeCollection({ id: 2, name: "Other" }),
  ],
  measureText = function measureText(text: string): {
    readonly width: number;
  } {
    return {
      width: text.length * CHAR_WIDTH_PX,
    };
  },
  note = function note(
    id: number,
    denomination: string,
    isOwned = false,
  ): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id, owned: isOwned });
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
  openOwnershipPanel = async function openOwnershipPanel(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(screen.getByRole("button", { name: "Ownership…" }));
    return screen.findByRole("dialog", { name: "Ownership" });
  },
  chooseOwnership = async function chooseOwnership({
    count,
    label,
    panel,
    user,
  }: {
    readonly count: number;
    readonly label: string;
    readonly panel: LockedHTMLElement;
    readonly user: UserEvent;
  }): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("radio", {
        name: label,
      }),
    );
    let nameText = "";
    if (count !== 1) {
      nameText = "s";
    }
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: `Apply to ${count} note${nameText}`,
      }),
    );
  },
  setupOwnershipUser = function setupOwnershipUser(): UserEvent {
    const user = userEvent.setup();
    renderTable();
    return user;
  },
  selectAllRows = async function selectAllRows(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("checkbox", { name: "Select all visible rows" }),
    );
    return screen.getByRole("region", { name: "Selection actions" });
  },
  expectNoLegacyOwnershipButtons = function expectNoLegacyOwnershipButtons(
    bar: LockedHTMLElement,
  ): void {
    // The pair of write-on-click buttons is gone: one panel stages the state.
    expect(
      within(domTypeGuards.requireHTMLElement(bar)).queryByRole("button", {
        name: "Mark owned",
      }),
    ).not.toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(bar)).queryByRole("button", {
        name: "Mark unowned",
      }),
    ).not.toBeInTheDocument();
  },
  expectOwnershipActionOpensPanel =
    async function expectOwnershipActionOpensPanel(
      user: UserEvent,
      bar: LockedHTMLElement,
    ): Promise<void> {
      const ownershipButton = within(
        domTypeGuards.requireHTMLElement(bar),
      ).getByRole("button", {
        name: "Ownership…",
      });

      expect(ownershipButton).toHaveAttribute("aria-haspopup", "dialog");
      expect(ownershipButton).toHaveAttribute("aria-expanded", "false");

      {
        const panel = await openOwnershipPanel(user);

        expect(ownershipButton).toHaveAttribute("aria-expanded", "true");
        expect(updateNotesOwned).not.toHaveBeenCalled();

        await chooseOwnership({
          count: SELECTED_NOTE_COUNT,
          label: "Owned",
          panel,
          user,
        });
      }
    },
  expectOwnedWriteResults =
    async function expectOwnedWriteResults(): Promise<void> {
      await expect(
        screen.findByText("Marked 3 notes as owned"),
      ).resolves.toBeInTheDocument();
      expect(getNotes).toHaveBeenCalledTimes(2);
      expect(notesDatabase.notes.every((entry) => entry.owned)).toBe(true);
      expect(
        screen.queryByRole("dialog", { name: "Ownership" }),
      ).not.toBeInTheDocument();
    },
  applyUnownedToSelectedRows = async function applyUnownedToSelectedRows(
    user: UserEvent,
  ): Promise<void> {
    const panel = await openOwnershipPanel(user);

    expect(
      within(panel).getByText("2 of 2 currently owned"),
    ).toBeInTheDocument();

    await chooseOwnership({ count: 2, label: "Unowned", panel, user });
  },
  expectOwnedRadioFocused = async function expectOwnedRadioFocused(
    user: UserEvent,
  ): Promise<void> {
    const panel = await openOwnershipPanel(user);

    expect(within(panel).getByRole("radio", { name: "Owned" })).toHaveFocus();
  },
  applySingleOwnedAndExpectFailure =
    async function applySingleOwnedAndExpectFailure(
      user: UserEvent,
    ): Promise<void> {
      const panel = await openOwnershipPanel(user);

      await chooseOwnership({ count: 1, label: "Owned", panel, user });

      await expect(
        within(panel).findByText("Ownership could not be saved."),
      ).resolves.toBeInTheDocument();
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
  mockCanvasTextMetrics = function mockCanvasTextMetrics(): void {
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
    mockCanvasTextMetrics();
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

    notesDatabase.notes = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];

    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: [...notesDatabase.notes],
      };
      return returnValue;
    });
    vi.mocked(updateNotesOwned).mockImplementation(
      async (
        collectionId: number,
        ids: readonly number[],
        isOwned: boolean,
      ) => {
        await Promise.resolve();
        notesDatabase.notes = notesDatabase.notes.map((entry) => {
          if (ids.includes(entry.id)) {
            return { ...entry, owned: isOwned };
          }
          return entry;
        });

        return {
          notes: ids.flatMap((id) =>
            notesDatabase.notes.filter((entry) => entry.id === id),
          ),
        };
      },
    );
  };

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
  },
);

describe("bulk ownership from the selection bar", () => {
  test("one Ownership… action opens a panel and writes only after Apply", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = setupOwnershipUser(),
        bar = await selectAllRows(user);

      expect(within(bar).getByText("3 selected")).toBeInTheDocument();

      expectNoLegacyOwnershipButtons(bar);

      await expectOwnershipActionOpensPanel(user, bar);

      await waitFor(() => {
        expect(updateNotesOwned).toHaveBeenCalledWith(
          1,
          [1, 2, THIRD_NOTE_ID],
          true,
        );
      });

      await expectOwnedWriteResults();
    });
  });

  test("unowned writes only the selected rows, in table order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesDatabase.notes = [
        note(1, "AAAA", true),
        note(2, "BBBB", true),
        note(THIRD_NOTE_ID, "CCCC", true),
      ];
      const user = setupOwnershipUser();

      await selectRows(user, ["AAAA", "CCCC"]);
      await applyUnownedToSelectedRows(user);

      await waitFor(() => {
        expect(updateNotesOwned).toHaveBeenCalledWith(
          1,
          [1, THIRD_NOTE_ID],
          false,
        );
      });

      expect(notesDatabase.notes.map((entry) => entry.owned)).toStrictEqual([
        false,
        true,
        false,
      ]);
    });
  });

  test("escape closes the panel without writing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = setupOwnershipUser();

      await selectRows(user, ["AAAA"]);
      await expectOwnedRadioFocused(user);

      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("dialog", { name: "Ownership" }),
      ).not.toBeInTheDocument();
      expect(updateNotesOwned).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Ownership…" }),
        ).toHaveFocus();
      });
    });
  });

  test("a failed write keeps the panel and names the failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(updateNotesOwned).mockRejectedValueOnce(
        new Error("Ownership could not be saved."),
      );
      const user = setupOwnershipUser();

      await selectRows(user, ["AAAA"]);
      await applySingleOwnedAndExpectFailure(user);

      expect(screen.getByRole("dialog", { name: "Ownership" })).toHaveFocus();
      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toBeInTheDocument();

      // The failed write keeps the panel dismissible: Escape still reaches it.
      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("dialog", { name: "Ownership" }),
      ).not.toBeInTheDocument();
      expect(updateNotesOwned).toHaveBeenCalledTimes(1);
    });
  });
});
