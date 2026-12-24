import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";

// Typed factories for test fixtures. Every field has a real default so a test
// States only the values it cares about, and the object still matches the wire
// Shape the Rust server sends.

const makeTag = function makeTag(
    overrides: Readonly<Partial<DomainTypes.Tag>> = {},
  ): DomainTypes.Tag {
    return { id: 1, name: "tag", ...overrides };
  },
  makeImage = function makeImage(
    overrides: Readonly<Partial<DomainTypes.ImageRecord>> = {},
  ): DomainTypes.ImageRecord {
    return {
      localPath: "/api/images/notes/1/front-full.jpg",
      origin: "uploaded",
      sourceUrl: undefined,
      type: "front",
      variant: "full",
      ...overrides,
    };
  },
  noteDefaults: DomainTypes.Note = {
    catalog_number: "",
    collection_id: 1,
    created_at: undefined,
    denomination: "",
    display_order: 1,
    grade: "",
    grading_company: "",
    id: 1,
    images: [],
    issue_date: "",
    notes: "",
    owned: true,
    scraped_data: undefined,
    serial: "",
    tags: [],
    updated_at: undefined,
    url: "",
    watermark: "",
  },
  makeNote = function makeNote(
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    const returnValue = { ...noteDefaults, ...overrides };
    return returnValue;
  },
  makeCollection = function makeCollection(
    overrides: Readonly<Partial<DomainTypes.Collection>> = {},
  ): DomainTypes.Collection {
    return {
      created_at: "",
      display_order: 1,
      id: 1,
      name: "Collection",
      note_count: 0,
      updated_at: "",
      ...overrides,
    };
  },
  makeCategory = function makeCategory(
    overrides: Readonly<Partial<DomainTypes.Category>> = {},
  ): DomainTypes.Category {
    return {
      created_at: undefined,
      id: 1,
      name: "Category",
      showcase_count: 0,
      updated_at: undefined,
      ...overrides,
    };
  },
  makeCatalogEntry = function makeCatalogEntry(
    overrides: Readonly<Partial<DomainTypes.CatalogEntry>> = {},
  ): DomainTypes.CatalogEntry {
    return {
      catalog_number: "",
      denomination: "",
      issue_date: "",
      notes: "",
      source: "",
      ...overrides,
    };
  },
  makeShowcaseNode = function makeShowcaseNode(
    overrides: Readonly<Partial<DomainTypes.ShowcaseNode>> = {},
  ): DomainTypes.ShowcaseNode {
    return {
      category_id: undefined,
      children: [],
      cover_note: undefined,
      cover_note_id: undefined,
      id: 1,
      name: undefined,
      node_type: "note",
      note: undefined,
      note_id: undefined,
      parent_node_id: undefined,
      position: 1,
      ...overrides,
    };
  },
  makeShowcase = function makeShowcase(
    overrides: Readonly<Partial<DomainTypes.Showcase>> = {},
  ): DomainTypes.Showcase {
    return {
      catalog_entry_count: 0,
      category_ids: [],
      created_at: undefined,
      display_order: 1,
      entry_count: 0,
      id: 1,
      name: "Showcase",
      note_count: 0,
      owned_count: 0,
      required_collection_ids: [],
      updated_at: undefined,
      ...overrides,
    };
  },
  makeCondition = function makeCondition(
    overrides: Readonly<Partial<DomainTypes.FilterCondition>> = {},
  ): DomainTypes.FilterCondition {
    return {
      field: "denomination",
      id: "filter-test",
      negated: false,
      value: "",
      ...overrides,
    };
  },
  makeNoteInput = function makeNoteInput(
    overrides: Readonly<Partial<ApiTypes.NoteInput>> = {},
  ): ApiTypes.NoteInput {
    return {
      catalog_number: "",
      denomination: "",
      grade: "",
      grading_company: "",
      issue_date: "",
      notes: "",
      owned: false,
      serial: "",
      tags: [],
      url: "",
      watermark: "",
      ...overrides,
    };
  },
  noop = function noop(): void {},
  isAlwaysFalse = function isAlwaysFalse(): boolean {
    return false;
  },
  keyboardNativeDefaults: LockedDOMKeyboardEvent = {
    altKey: false,
    bubbles: true,
    cancelable: true,
    code: "",
    ctrlKey: false,
    currentTarget: document.body,
    defaultPrevented: false,
    getModifierState: isAlwaysFalse,
    key: "",
    metaKey: false,
    preventDefault: noop,
    repeat: false,
    shiftKey: false,
    stopPropagation: noop,
    target: document.body,
    timeStamp: 0,
    type: "keydown",
  },
  keyboardEventDefaults: Omit<
    LockedReactKeyboardEvent<LockedHTMLElement>,
    "nativeEvent"
  > = {
    altKey: false,
    bubbles: true,
    cancelable: true,
    charCode: 0,
    code: "",
    ctrlKey: false,
    currentTarget: document.body,
    defaultPrevented: false,
    detail: 0,
    eventPhase: 0,
    getModifierState: isAlwaysFalse,
    isDefaultPrevented: isAlwaysFalse,
    isPropagationStopped: isAlwaysFalse,
    isTrusted: false,
    key: "",
    keyCode: 0,
    locale: "",
    location: 0,
    metaKey: false,
    persist: noop,
    preventDefault: noop,
    repeat: false,
    shiftKey: false,
    stopPropagation: noop,
    target: document.body,
    timeStamp: 0,
    type: "keydown",
    which: 0,
  },
  makeKeyboardEvent = function makeKeyboardEvent(
    overrides: Readonly<
      Partial<LockedReactKeyboardEvent<LockedHTMLElement>>
    > = {},
  ): LockedReactKeyboardEvent<LockedHTMLElement> {
    const nativeEvent: LockedDOMKeyboardEvent = { ...keyboardNativeDefaults },
      returnValue = { ...keyboardEventDefaults, nativeEvent, ...overrides };
    return returnValue;
  },
  fixturesModule = {
    makeCatalogEntry,
    makeCategory,
    makeCollection,
    makeCondition,
    makeImage,
    makeKeyboardEvent,
    makeNote,
    makeNoteInput,
    makeShowcase,
    makeShowcaseNode,
    makeTag,
  };

export default fixturesModule;
