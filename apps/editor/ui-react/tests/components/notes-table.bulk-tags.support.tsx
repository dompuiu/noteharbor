import { render, screen, within } from "@testing-library/react";
import CanvasMockModule from "./notes-table-bulk-ownership-canvas";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import { vi } from "vitest";

var { makeCollection, makeNote, makeTag } = fixturesModule,
  { getNotes, getTags, updateNotesTags } = apiModule;

interface AddedTag {
  readonly id: number;
  readonly name: string;
}

interface StringLookup {
  readonly has: (value: string) => boolean;
}

interface TagUpdateOptions {
  readonly add: readonly string[];
  readonly ids: readonly number[];
  readonly removeKeys: StringLookup;
}

const { mockCanvasTextMetrics } = CanvasMockModule,
  notesState = { notes: [] as DomainTypes.Note[] },
  TAG_ID_STRIDE = 10,
  ADDED_TAG_ID_STRIDE = 100,
  THIRD_NOTE_ID = 3,
  collections = [
    makeCollection({ id: 1, name: "Test" }),
    makeCollection({ id: 2, name: "Other" }),
  ],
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
  buildAddedTags = function buildAddedTags(
    entryId: number,
    add: readonly string[],
    keptKeys: StringLookup,
  ): AddedTag[] {
    const added = add
      .filter((name) => !keptKeys.has(name.toLowerCase()))
      .map((name, index) => {
        const returnValue = {
          id: entryId * ADDED_TAG_ID_STRIDE + index,
          name,
        };
        return returnValue;
      });
    return added;
  },
  applyTagUpdate = function applyTagUpdate(
    entry: DomainTypes.Note,
    options: Readonly<TagUpdateOptions>,
  ): DomainTypes.Note {
    if (!options.ids.includes(entry.id)) {
      return entry;
    }
    const kept = entry.tags.filter(
        (tag) => !options.removeKeys.has(tag.name.toLowerCase()),
      ),
      keptKeys = new Set(kept.map((tag) => tag.name.toLowerCase())),
      added = buildAddedTags(entry.id, options.add, keptKeys);
    return { ...entry, tags: [...kept, ...added] };
  },
  setupViewport = function setupViewport(): void {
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
  },
  seedNotes = function seedNotes(): void {
    notesState.notes = [
      note(1, "AAAA", ["Hoard", "Silver"]),
      note(2, "BBBB", ["Hoard"]),
      note(THIRD_NOTE_ID, "CCCC", ["For sale", "Hoard"]),
    ];
  },
  setupGetNotesMock = function setupGetNotesMock(): void {
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: [...notesState.notes],
      };
      return returnValue;
    });
  },
  setupGetTagsMock = function setupGetTagsMock(): void {
    vi.mocked(getTags).mockResolvedValue({
      tags: [
        { id: 10, name: "Gold" },
        { id: 11, name: "Hoard" },
      ],
    });
  },
  setupUpdateNotesTagsMock = function setupUpdateNotesTagsMock(): void {
    vi.mocked(updateNotesTags).mockImplementation(
      async ({ add, noteIds: ids, remove }) => {
        await Promise.resolve();
        const removeKeys = new Set(remove.map((name) => name.toLowerCase())),
          options = { add, ids, removeKeys };
        notesState.notes = notesState.notes.map((entry) =>
          applyTagUpdate(entry, options),
        );
        return {
          notes: ids.flatMap((id) =>
            notesState.notes.filter((entry) => entry.id === id),
          ),
        };
      },
    );
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    setupViewport();
    seedNotes();
    setupGetNotesMock();
    setupGetTagsMock();
    setupUpdateNotesTagsMock();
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
      // eslint-disable-next-line eslint/no-await-in-loop -- One user-event instance clicks rows in order.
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
  bulkTagsSupport = {
    THIRD_NOTE_ID,
    addTagThroughInput,
    notesState,
    openTagsPanel,
    renderTable,
    selectRows,
    setupTest,
    tagNames,
    tagRow,
    updateNotesTags,
  };

export default bulkTagsSupport;
