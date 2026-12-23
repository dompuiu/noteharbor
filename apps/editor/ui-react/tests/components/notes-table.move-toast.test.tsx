import { act, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { ComponentType } from "react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import noteRowRenderCounterModule from "../support/note-row-render-counter";
import runWithSetupModule from "../support/run-with-setup";
import selectFieldModule from "../support/select-field";
import toastModule from "../../src/components/toast";
import userEvent from "@testing-library/user-event";
import windowedVirtualizerModule from "../support/windowed-virtualizer";

var { makeCollection, makeNote, makeTag } = fixturesModule,
  { noteRowRenderCount, resetNoteRowRenders } = noteRowRenderCounterModule,
  { ToastProvider } = toastModule,
  { chooseSelectOption } = selectFieldModule,
  { virtualizerStats } = windowedVirtualizerModule,
  { getNote, getNotes, getTags, moveNote, updateNote } = apiModule;

// The move toast used to be table state, so showing or dismissing it re-rendered
// The whole Table screen. It now owns its message and its timer, and this suite
// Keeps it that way: the toast's own lifecycle must not reach the table.
vi.mock("../../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("../support/windowed-virtualizer");

  return {
    default: makeWindowedVirtualizer({ overscan: 5, rowHeight: 45 }),
  };
});

vi.mock("../../src/components/note-row", async (importOriginal) => {
  const actual = await importOriginal<{
      default: ComponentType<{ note: DomainTypes.Note }>;
    }>(),
    {
      default: { trackNoteRows },
    } = await import("../support/note-row-render-counter");

  return {
    default: trackNoteRows(actual.default),
  };
});

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      scrapeTimeoutMessage: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => {
        collections: { id: number; is_default: number; name: string }[];
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; is_default: number; name: string }[];
        } => {
          const returnValue = {
            collections: [
              { id: 1, is_default: 1, name: "Test" },
              { id: 2, is_default: 0, name: "Other" },
            ],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const DEFAULT_SCROLLER_HEIGHT = 600,
  notesState: { database: DomainTypes.Note[] } = { database: [] },
  MOVE_TOAST_DURATION_MS = 4000,
  THIRD_NOTE_ID = 3,
  collections = [
    makeCollection({ id: 1, name: "Test" }),
    makeCollection({ id: 2, name: "Other" }),
  ],
  // The toast clears itself on a four-second timer. Rather than wait it out,
  // The test captures that one timeout and fires it: the assertion is about the
  // Dismissal path, not about wall-clock time. Every other timer passes through.
  realSetTimeout = setTimeout,
  dismissTimers: ((...arguments_: readonly unknown[]) => void)[] = [],
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
    });
  },
  noteById = function noteById(id: number): DomainTypes.Note {
    const found = notesState.database.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`missing note ${id}`);
    }

    return found;
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  renderTable = function renderTable({
    shellHost = false,
  }: { readonly shellHost?: boolean } = {}): ReturnType<typeof render> {
    const table = (
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NotesTable
          collection={collections[0]}
          collectionId={1}
          collections={collections}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>
    );

    let value = table;
    if (shellHost) {
      value = <ToastProvider>{table}</ToastProvider>;
    }
    return render(value);
  },
  scrollerFor = function scrollerFor(container: LockedHTMLElement): Element {
    return requireElement(
      container.querySelector(".table-scroll-x"),
      "table scroller",
    );
  },
  setScrollMetrics = function setScrollMetrics(
    scroller: LockedElement,
    { height = DEFAULT_SCROLLER_HEIGHT }: { readonly height?: number } = {},
  ): void {
    Object.defineProperties(scroller, {
      clientHeight: {
        configurable: true,
        value: height,
      },
      scrollHeight: {
        configurable: true,
        value: height,
      },
    });
    dispatchEvent(new Event("resize"));
  },
  flushFrame = async function flushFrame(): Promise<void> {
    await act(async () => {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    });
  },
  // The move's own renders include a deferred list commit that trails the one
  // That drops the note. Wait until the table has stopped committing before
  // Measuring what the toast's dismissal does.
  settleTable = async function settleTable(): Promise<void> {
    let previous = -1;

    while (previous !== virtualizerStats.renders) {
      previous = virtualizerStats.renders;
      await flushFrame();
    }
  },
  mockNotesApi = function mockNotesApi(): void {
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesState.database,
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: noteById(id),
      };
      return returnValue;
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(updateNote).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const returnValue = {
        note: {
          ...noteById(id),
          ...payload,
          tags: payload.tags.map((name) => makeTag({ name })),
        },
      };
      return returnValue;
    });
    vi.mocked(moveNote).mockImplementation(
      async ({ id, targetCollectionId }) => {
        await Promise.resolve();
        const returnValue = {
          note: { ...noteById(id), collection_id: targetCollectionId },
        };
        return returnValue;
      },
    );
  },
  openNoteMoveEditor = async function openNoteMoveEditor(
    user: ReturnType<typeof userEvent.setup>,
    container: LockedHTMLElement,
  ): Promise<void> {
    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    await user.click(
      screen.getByRole("button", { name: "Actions for NOTE-1" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    await screen.findByLabelText("Denomination");
  },
  selectOtherCollection = async function selectOtherCollection(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await chooseSelectOption(user, "Collection", "Other");
    // A move has to say where the note lands in the destination collection.
    await chooseSelectOption(
      user,
      "Position in collection",
      "Start of collection",
    );
    await user.click(screen.getByRole("button", { name: "Save & close" }));
  },
  expectMovedToast = async function expectMovedToast(): Promise<void> {
    await expect(screen.findByRole("status")).resolves.toHaveTextContent(
      "Moved to Other.",
    );
  },
  resetTableRenderBudget = function resetTableRenderBudget(): void {
    resetNoteRowRenders();
    virtualizerStats.renders = 0;
  },
  expectToastDismissalLeavesTableQuiet =
    function expectToastDismissalLeavesTableQuiet(): void {
      // Dismissal is the toast's own timer, so the table must not commit and no
      // Note row may render for it.
      expect(dismissTimers).toHaveLength(1);

      act(() => {
        dismissTimers[0]();
      });

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(noteRowRenderCount()).toBe(0);
      expect(virtualizerStats.renders).toBe(0);
    },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    dismissTimers.length = 0;
    localStorage.clear();
    virtualizerStats.renders = 0;
    resetNoteRowRenders();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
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

    notesState.database = [
      note(1, "NOTE-1"),
      note(2, "NOTE-2"),
      note(THIRD_NOTE_ID, "NOTE-3"),
    ];
    mockNotesApi();
    vi.spyOn(globalThis, "setTimeout").mockImplementation((callback, delay) => {
      if (delay === MOVE_TOAST_DURATION_MS) {
        dismissTimers.push(callback);
        return realSetTimeout(() => {}, 0);
      }

      return realSetTimeout(callback, delay);
    });
  };

describe("moving a note to another collection", () => {
  test("the toast shows the destination and dismisses without touching the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();

      await openNoteMoveEditor(user, container);

      // The Collection field is the select that starts on this collection.
      expect(screen.getByDisplayValue("Test")).toBeInTheDocument();

      await selectOtherCollection(user);
      await expectMovedToast();
      await settleTable();
      resetTableRenderBudget();
      expectToastDismissalLeavesTableQuiet();
    });
  });

  test("under the shell's host the table raises no second toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable({ shellHost: true });

      await openNoteMoveEditor(user, container);
      await selectOtherCollection(user);

      // One card: findByRole refuses a second. The shell's host replaced the
      // Table's local one.
      await expectMovedToast();

      // The production path keeps the same promise as the local host: showing
      // And dismissing the message never commits the table.
      await settleTable();
      resetTableRenderBudget();
      expectToastDismissalLeavesTableQuiet();
    });
  });
});
