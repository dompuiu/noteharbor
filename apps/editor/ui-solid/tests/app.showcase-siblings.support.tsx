/* oxlint-disable eslint/sort-imports, eslint/sort-keys, unicorn-js/consistent-arrow-return-style -- The app showcase-siblings support suite mirrors the React scenarios and shares their fixtures and assertions. */
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import showcaseAppModule from "./support/showcase-app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import showcasesModule from "../src/lib/showcases";
import { useLocation } from "@solidjs/router";
import { vi } from "vitest";

interface NoteNodeOptions {
  readonly position?: number;
  readonly siblingCount?: number;
}

const {
    getCategories,
    getAllNotes,
    getCollections,
    getHealth,
    getNoteSiblings,
    getShowcases,
    updateNode,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  FRONT = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/front.jpg`,
      type: "front",
      variant: "thumbnail",
    });
    return returnValue;
  },
  BACK = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/back.jpg`,
      type: "back",
      variant: "thumbnail",
    });
    return returnValue;
  },
  CURRENT_NOTE_ID = 101,
  OWNED_SIBLING_ID = 201,
  IN_SHOWCASE_SIBLING_ID = 202,
  SEEN_SIBLING_ID = 203,
  CURRENT_NOTE_NODE_ID = 30,
  IN_SHOWCASE_SIBLING_NODE_ID = 31,
  OTHER_NOTE_ID = 150,
  SIBLING_COUNT = 3,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22a",
      collection_id: 1,
      denomination: "1 leu",
      grade: "66 EPQ",
      grading_company: "PMG",
      id,
      images: [FRONT(id)],
      issue_date: "1917",
      owned: true,
      serial: "A.1",
      updated_at: `rev-${id}`,
      ...overrides,
    });
  },
  CURRENT = note(CURRENT_NOTE_ID, {
    images: [FRONT(CURRENT_NOTE_ID), BACK(CURRENT_NOTE_ID)],
  }),
  OWNED_SIBLING = note(OWNED_SIBLING_ID, {
    catalog_number: "23b",
    collection_id: 2,
    denomination: "2 lei",
    grade: "67 EPQ",
    images: [FRONT(OWNED_SIBLING_ID), BACK(OWNED_SIBLING_ID)],
    issue_date: "1919",
    owned: true,
    serial: "B.2",
    tags: [{ id: 1, name: "rare" }],
  }),
  IN_SHOWCASE_SIBLING = note(IN_SHOWCASE_SIBLING_ID, {
    catalog_number: "24c",
    collection_id: 1,
    denomination: "5 lei",
    grade: "65 EPQ",
    issue_date: "1920",
    owned: true,
    serial: "C.3",
  }),
  SEEN_SIBLING = note(SEEN_SIBLING_ID, {
    catalog_number: "25d",
    collection_id: 2,
    denomination: "10 lei",
    grade: "64",
    issue_date: "1921",
    owned: false,
    serial: "D.4",
  }),
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
    { position = 1, siblingCount }: NoteNodeOptions = {},
  ): DomainTypes.ShowcaseNode {
    let value: { sibling_count?: number } = {};
    if (siblingCount !== undefined) {
      value = { sibling_count: siblingCount };
    }
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: 10,
      position,
      ...value,
    });
  },
  categoryNode = function categoryNode(
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children,
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  siblingTree = function siblingTree(
    count = SIBLING_COUNT,
  ): readonly DomainTypes.ShowcaseNode[] {
    return [
      categoryNode([
        noteNode(CURRENT_NOTE_NODE_ID, CURRENT, { siblingCount: count }),
        noteNode(IN_SHOWCASE_SIBLING_NODE_ID, IN_SHOWCASE_SIBLING, {
          position: 2,
          siblingCount: 0,
        }),
      ]),
    ];
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <span data-testid="hash">{location.hash}</span>;
  },
  renderAt = function renderAt(
    path: string,
  ): ReturnType<typeof renderShowcaseRoute> {
    return renderShowcaseRoute(
      path,
      (children) => (
        <CollectionsProvider>
          <ShowcasesProvider>
            <ShellContent>{children()}</ShellContent>
          </ShowcasesProvider>
        </CollectionsProvider>
      ),
      LocationProbe,
    );
  },
  mockSiblingCollections = function mockSiblingCollections(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Alpha" }),
        makeCollection({ id: 2, name: "Beta" }),
      ],
    });
  },
  mockSiblingShowcases = function mockSiblingShowcases(): void {
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({
          catalog_entry_count: 2,
          entry_count: 2,
          id: 1,
          name: "My showcase",
          note_count: 2,
          owned_count: 2,
        }),
      ],
    });
  },
  mockSiblingUpdateNode = function mockSiblingUpdateNode(): void {
    vi.mocked(updateNode).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const returnValue = {
        node: noteNode(
          id,
          [CURRENT, OWNED_SIBLING, IN_SHOWCASE_SIBLING, SEEN_SIBLING].find(
            (entry) => entry.id === payload.note_id,
          ) ?? CURRENT,
          { siblingCount: SIBLING_COUNT },
        ),
      };
      return returnValue;
    });
  },
  mockSiblingApis = function mockSiblingApis(): void {
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [CURRENT] });
    vi.mocked(getNoteSiblings).mockResolvedValue([
      OWNED_SIBLING,
      IN_SHOWCASE_SIBLING,
      SEEN_SIBLING,
    ]);
    mockSiblingUpdateNode();
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    localStorage.clear();
    mockSiblingCollections();
    mockSiblingShowcases();
    mockSiblingApis();
  },
  siblingSupport = {
    BACK,
    CURRENT,
    CURRENT_NOTE_ID,
    CURRENT_NOTE_NODE_ID,
    FRONT,
    IN_SHOWCASE_SIBLING,
    IN_SHOWCASE_SIBLING_NODE_ID,
    OTHER_NOTE_ID,
    OWNED_SIBLING,
    SEEN_SIBLING,
    SIBLING_COUNT,
    renderAt,
    categoryNode,
    note,
    noteNode,
    requireElement,
    setupTest,
    siblingTree,
  };

export default siblingSupport;
