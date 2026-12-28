import type DomainTypes from "../src/types/domain";
import FakeResizeObserver from "./support/fake-resize-observer";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import preloadAllNotesScreen from "./support/preload-all-notes-screen";
import { vi } from "vitest";

const {
    getAllNotes,
    getCollections,
    getHealth,
    getNote,
    getNotes,
    getShowcases,
  } = apiModule,
  { makeCollection, makeNote } = fixturesModule,
  noopNotesResolver = (): void => undefined,
  required = function required<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("Expected value to be present");
    }
    return value;
  },
  THIRD_NOTE_ID = 3,
  FIFTH_NOTE_ID = 5,
  HORIZONTAL_PAN_OFFSET = 200,
  WALK_STEPS = 4,
  WALK_SETTLE_MS = 210,
  DETAIL_FETCH_DELAY_MS = 250,
  COLLECTIONS: DomainTypes.Collection[] = [
    makeCollection({ id: 1, name: "Serban's Notes" }),
    makeCollection({ id: 2, name: "Vault" }),
  ],
  collectionOrderValueFor = function collectionOrderValueFor(
    collectionId: number,
  ): number {
    if (collectionId === 1) {
      return 1;
    }
    return 2;
  },
  baseNoteFields = function baseNoteFields(
    id: number,
    collection: DomainTypes.Collection,
  ): Readonly<Partial<DomainTypes.Note>> {
    return {
      catalog_number: `Cat ${id}`,
      collection: collection.name,
      collection_id: collection.id,
      collection_name: collection.name,
      collection_order: collectionOrderValueFor(collection.id),
      denomination: `NOTE-${id}`,
      display_order: id,
      grade: "",
      grading_company: "",
      id,
      issue_date: "",
      serial: "",
      url: undefined,
    };
  },
  note = function note(
    id: number,
    collection: DomainTypes.Collection,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({ ...baseNoteFields(id, collection), ...overrides });
  },
  NOTES = [
    note(1, COLLECTIONS[0], {
      catalog_number: "Fr. 2300",
      denomination: "1 Leu",
      grade: "66 EPQ",
      grading_company: "PMG",
      issue_date: "05/13/1893",
      serial: "SER-1",
      tags: [{ id: 1, name: "star" }],
    }),
    note(2, COLLECTIONS[0], {
      catalog_number: "Fr. 500",
      denomination: "100 Lei",
      grade: "58",
      grading_company: "PCGS",
      issue_date: "12/21/1938",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, COLLECTIONS[1], {
      catalog_number: "P-22a",
      denomination: "25 Bani",
      grade: "40",
      grading_company: "TQG",
      issue_date: "01/01/1917",
      serial: "SER-3",
      tags: [{ id: 2, name: "rare" }],
    }),
  ],
  findNote = function findNote(id: number): DomainTypes.Note {
    const found = NOTES.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  stubResizeObserver = function stubResizeObserver(): void {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  },
  mockDefaultApiResponses = function mockDefaultApiResponses(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({ collections: COLLECTIONS });
    vi.mocked(getNotes).mockImplementation(async (collectionId) => {
      await Promise.resolve();
      const returnValue = {
        notes: NOTES.filter((entry) => entry.collection_id === collectionId),
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: findNote(id),
      };
      return returnValue;
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: NOTES });
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadAllNotesScreen();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    localStorage.clear();
    stubResizeObserver();
    mockDefaultApiResponses();
  },
  fixtures = {
    COLLECTIONS,
    DETAIL_FETCH_DELAY_MS,
    FIFTH_NOTE_ID,
    HORIZONTAL_PAN_OFFSET,
    NOTES,
    THIRD_NOTE_ID,
    WALK_SETTLE_MS,
    WALK_STEPS,
    findNote,
    getAllNotes,
    getCollections,
    getHealth,
    getNote,
    getNotes,
    getShowcases,
    mockDefaultApiResponses,
    noopNotesResolver,
    note,
    required,
    setupTest,
    stubResizeObserver,
  };

export default fixtures;
