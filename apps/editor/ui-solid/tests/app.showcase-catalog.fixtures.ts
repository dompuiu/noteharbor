import type DomainTypes from "../src/types/domain";
import fixturesModule from "./support/fixtures";

const { makeCatalogEntry, makeImage, makeNote, makeShowcaseNode } =
    fixturesModule,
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
  OWNED_NOTE_ID = 101,
  SECOND_OWNED_NOTE_ID = 105,
  SEEN_NOTE_ID = 103,
  PICKER_NOTE_ID = 201,
  CATALOG_26_NOTE_ID = 106,
  CATALOG_27_NOTE_ID = 107,
  OWNED_NOTE_NODE_ID = 30,
  SECOND_NOTE_NODE_ID = 31,
  THIRD_CHILD_NODE_ID = 32,
  PRESENTATION_NOTE_NODE_ID = 400,
  SECOND_PRESENTATION_NODE_ID = 401,
  BARE_NOTE_NODE_ID = 402,
  ENTRY_NODE_ID = 22,
  FIRST_ROOT_CHILD_NODE_ID = 20,
  FIRST_PLACEHOLDER_NODE_ID = 501,
  SECOND_PLACEHOLDER_NODE_ID = 502,
  THIRD_POSITION = 3,
  FOURTH_POSITION = 4,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      collection_id: 1,
      id,
      images: overrides.images ?? [FRONT(id)],
      updated_at: `rev-${id}`,
      ...overrides,
    });
  },
  OWNED_NOTE = note(OWNED_NOTE_ID, {
    catalog_number: "22a",
    denomination: "1 leu",
    issue_date: "1917",
  }),
  SECOND_OWNED_ENTRY_NOTE = note(SECOND_OWNED_NOTE_ID, {
    catalog_number: "23b",
    denomination: "2 lei",
    issue_date: "1919",
  }),
  SEEN_NOTE = note(SEEN_NOTE_ID, {
    catalog_number: "24c",
    denomination: "5 lei",
    issue_date: "1920",
    owned: false,
  }),
  PICKER_NOTE = note(PICKER_NOTE_ID, {
    catalog_number: "25d",
    denomination: "10 lei",
    issue_date: "1921",
  }),
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
    position = 1,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: 10,
      position,
    });
  },
  entryNode = function entryNode(
    id: number,
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> = {},
    position = 1,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      entry: makeCatalogEntry({
        denomination: "1 leu",
        issue_date: "1917",
        ...entry,
      }),
      id,
      node_type: "catalog_entry",
      parent_node_id: 10,
      position,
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
  catalogTree = function catalogTree(): readonly DomainTypes.ShowcaseNode[] {
    return [
      categoryNode([
        // Two owned note leaves, one seen reference, and one planned shell: the
        // Three card states the checklist paints.
        noteNode(OWNED_NOTE_NODE_ID, OWNED_NOTE),
        noteNode(SECOND_NOTE_NODE_ID, SECOND_OWNED_ENTRY_NOTE, 2),
        noteNode(THIRD_CHILD_NODE_ID, SEEN_NOTE, THIRD_POSITION),
        entryNode(
          ENTRY_NODE_ID,
          { catalog_number: "25d", denomination: "10 lei", issue_date: "1921" },
          FOURTH_POSITION,
        ),
      ]),
    ];
  },
  presentationOnlyTree =
    function presentationOnlyTree(): DomainTypes.ShowcaseNode[] {
      return [
        categoryNode([
          noteNode(PRESENTATION_NOTE_NODE_ID, OWNED_NOTE),
          noteNode(SECOND_PRESENTATION_NODE_ID, SEEN_NOTE, 2),
        ]),
      ];
    },
  catalogFixtures = {
    BACK,
    BARE_NOTE_NODE_ID,
    CATALOG_26_NOTE_ID,
    CATALOG_27_NOTE_ID,
    ENTRY_NODE_ID,
    FIRST_PLACEHOLDER_NODE_ID,
    FIRST_ROOT_CHILD_NODE_ID,
    FOURTH_POSITION,
    FRONT,
    OWNED_NOTE,
    OWNED_NOTE_ID,
    OWNED_NOTE_NODE_ID,
    PICKER_NOTE,
    PICKER_NOTE_ID,
    PRESENTATION_NOTE_NODE_ID,
    SECOND_NOTE_NODE_ID,
    SECOND_OWNED_ENTRY_NOTE,
    SECOND_OWNED_NOTE_ID,
    SECOND_PLACEHOLDER_NODE_ID,
    SECOND_PRESENTATION_NODE_ID,
    SEEN_NOTE,
    SEEN_NOTE_ID,
    THIRD_CHILD_NODE_ID,
    THIRD_POSITION,
    catalogTree,
    categoryNode,
    entryNode,
    note,
    noteNode,
    presentationOnlyTree,
  };

export default catalogFixtures;
