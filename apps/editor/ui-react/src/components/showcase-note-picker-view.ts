import type DomainTypes from "../types/domain";
import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import apiModule from "../lib/api";
import collectTagNames from "../lib/tag-names";
import noteFieldsModule from "../lib/note-fields";
import showcasePickerViewModule from "../lib/showcase-picker-view";

type ShowcaseNotePickerProperties =
  ShowcaseNotePickerTypes["ShowcaseNotePickerProperties"];
type PickerReferences = ShowcaseNotePickerTypes["PickerReferences"];
type PickerSources = ShowcaseNotePickerTypes["PickerSources"];
type PickerState = ShowcaseNotePickerTypes["PickerState"];
type PickerView = ShowcaseNotePickerTypes["PickerView"];
type PickerViewControls = ShowcaseNotePickerTypes["PickerViewControls"];
type PickerListStateOptions = ShowcaseNotePickerTypes["PickerListStateOptions"];
type PickerMountProperties = ShowcaseNotePickerTypes["PickerMountProperties"];

const { getAllNotes } = apiModule,
  { showcasePickerFields } = noteFieldsModule,
  { applyPickerView } = showcasePickerViewModule,
  loadNotesForCollections = async function loadNotesForCollections(
    collections: readonly DomainTypes.Collection[],
  ): Promise<readonly DomainTypes.Note[] | undefined> {
    if (collections.length === 0) {
      return undefined;
    }
    const payload = await getAllNotes(collections, showcasePickerFields);
    return payload.notes;
  },
  addedNoteIds = function addedNoteIds(
    node: DomainTypes.ShowcaseNode | undefined,
  ): Readonly<Set<number>> {
    return new Set(
      (node?.children ?? [])
        .filter((child) => child.node_type === "note")
        .map((child) => child.note_id)
        .filter((noteId): noteId is number => noteId !== undefined),
    );
  },
  pickerAvailableNotes = function pickerAvailableNotes(
    notes: readonly DomainTypes.Note[],
    excludeNoteIds: readonly number[] | undefined,
  ): readonly DomainTypes.Note[] {
    const excludedIds = new Set(excludeNoteIds);
    return notes.filter((note) => !excludedIds.has(note.id));
  },
  hasCatalogFinder = function hasCatalogFinder(
    properties: ShowcaseNotePickerProperties,
  ): boolean {
    return (
      properties.embedded === true ||
      properties.singleSelect === true ||
      properties.node?.node_type === "catalog_entry"
    );
  },
  pickerVisibleNotes = function pickerVisibleNotes(
    availableNotes: readonly DomainTypes.Note[],
    isCatalogFinder: boolean,
    controls: PickerViewControls,
  ): readonly DomainTypes.Note[] {
    return applyPickerView(availableNotes, {
      conditions: controls.conditions,
      ownedFirst: isCatalogFinder,
      sortDirection: controls.sortDirection,
      sortKey: controls.sortKey,
    });
  },
  computePickerView = function computePickerView(
    properties: ShowcaseNotePickerProperties,
    notes: readonly DomainTypes.Note[],
    controls: PickerViewControls,
  ): PickerView {
    const availableNotes = pickerAvailableNotes(
        notes,
        properties.excludeNoteIds,
      ),
      isCatalogFinder = hasCatalogFinder(properties);
    return {
      availableNotes,
      catalogFinder: isCatalogFinder,
      tagNames: collectTagNames(notes),
      visible: pickerVisibleNotes(availableNotes, isCatalogFinder, controls),
    };
  },
  pickerViewFrom = function pickerViewFrom(
    properties: ShowcaseNotePickerProperties,
    sources: PickerSources,
    state: PickerState,
  ): PickerView {
    return computePickerView(properties, sources.notesState.data, {
      conditions: state.conditionsState.conditions,
      sortDirection: state.sortState.sortDirection,
      sortKey: state.sortState.sortKey,
    });
  },
  pickerListOptions = function pickerListOptions(
    sources: PickerSources,
    state: PickerState,
    view: PickerView,
  ): PickerListStateOptions {
    return {
      addedIds: sources.addedIds,
      conditions: state.conditionsState.conditions,
      filterBarRef: state.references.filterBarReference,
      listRef: state.references.listReference,
      sortDirection: state.sortState.sortDirection,
      sortKey: state.sortState.sortKey,
      visible: view.visible,
    };
  },
  pickerMountProperties = function pickerMountProperties(
    properties: ShowcaseNotePickerProperties,
    references: PickerReferences,
  ): PickerMountProperties {
    return {
      embedded: properties.embedded ?? false,
      filterBarRef: references.filterBarReference,
      onClose: properties.onClose,
      panelRef: references.panelReference,
    };
  },
  showcaseNotePickerViewModule = {
    addedNoteIds,
    loadNotesForCollections,
    pickerListOptions,
    pickerMountProperties,
    pickerViewFrom,
  };

export default showcaseNotePickerViewModule;
