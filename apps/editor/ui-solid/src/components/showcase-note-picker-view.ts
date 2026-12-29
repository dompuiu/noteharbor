/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- The showcase-note-picker-view module keeps the ported React structure and co-located handlers. */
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

const { getAllNotes: getAllNotesSolid } = apiModule,
  { showcasePickerFields: showcasePickerFieldsSolid } = noteFieldsModule,
  { applyPickerView: applyPickerViewSolid } = showcasePickerViewModule,
  loadNotesForCollectionsSolid = async function loadNotesForCollectionsSolid(
    collectionsSolid: readonly DomainTypes.Collection[],
  ): Promise<readonly DomainTypes.Note[] | undefined> {
    if (collectionsSolid.length === 0) {
      return undefined;
    }
    const payloadSolid = await getAllNotesSolid(
      collectionsSolid,
      showcasePickerFieldsSolid,
    );
    return payloadSolid.notes;
  },
  addedNoteIdsSolid = function addedNoteIdsSolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): Readonly<Set<number>> {
    return new Set(
      (nodeSolid?.children ?? [])
        .filter((childSolid) => childSolid.node_type === "note")
        .map((childSolid) => childSolid.note_id)
        .filter(
          (noteIdSolid): noteIdSolid is number => noteIdSolid !== undefined,
        ),
    );
  },
  pickerAvailableNotesSolid = function pickerAvailableNotesSolid(
    notesSolid: readonly DomainTypes.Note[],
    excludeNoteIdsSolid: readonly number[] | undefined,
  ): readonly DomainTypes.Note[] {
    const excludedIdsSolid = new Set(excludeNoteIdsSolid);
    return notesSolid.filter(
      (noteSolid) => !excludedIdsSolid.has(noteSolid.id),
    );
  },
  hasCatalogFinderSolid = function hasCatalogFinderSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
  ): boolean {
    return (
      propertiesSolid.embedded === true ||
      propertiesSolid.singleSelect === true ||
      propertiesSolid.node?.node_type === "catalog_entry"
    );
  },
  pickerVisibleNotesSolid = function pickerVisibleNotesSolid(
    availableNotesSolid: readonly DomainTypes.Note[],
    isCatalogFinderSolid: boolean,
    controlsSolid: PickerViewControls,
  ): readonly DomainTypes.Note[] {
    return applyPickerViewSolid(availableNotesSolid, {
      conditions: controlsSolid.conditions,
      ownedFirst: isCatalogFinderSolid,
      sortDirection: controlsSolid.sortDirection,
      sortKey: controlsSolid.sortKey,
    });
  },
  computePickerViewSolid = function computePickerViewSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    notesSolid: readonly DomainTypes.Note[],
    controlsSolid: PickerViewControls,
  ): PickerView {
    const availableNotesSolid = pickerAvailableNotesSolid(
        notesSolid,
        propertiesSolid.excludeNoteIds,
      ),
      isCatalogFinderSolid = hasCatalogFinderSolid(propertiesSolid);
    return {
      availableNotes: availableNotesSolid,
      catalogFinder: isCatalogFinderSolid,
      tagNames: collectTagNames(notesSolid),
      visible: pickerVisibleNotesSolid(
        availableNotesSolid,
        isCatalogFinderSolid,
        controlsSolid,
      ),
    };
  },
  pickerViewFromSolid = function pickerViewFromSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    sourcesSolid: PickerSources,
    stateSolid: PickerState,
  ): PickerView {
    return computePickerViewSolid(
      propertiesSolid,
      sourcesSolid.notesState.data,
      {
        conditions: stateSolid.conditionsState.conditions,
        sortDirection: stateSolid.sortState.sortDirection,
        sortKey: stateSolid.sortState.sortKey,
      },
    );
  },
  pickerListOptionsSolid = function pickerListOptionsSolid(
    sourcesSolid: PickerSources,
    stateSolid: PickerState,
    viewSolid: PickerView,
  ): PickerListStateOptions {
    return {
      get addedIds(): Readonly<Set<number>> {
        return sourcesSolid.addedIds;
      },
      get conditions(): readonly DomainTypes.FilterCondition[] {
        return stateSolid.conditionsState.conditions;
      },
      filterBarRef: stateSolid.references.filterBarReference,
      listRef: stateSolid.references.listReference,
      get sortDirection(): DomainTypes.SortDirection {
        return stateSolid.sortState.sortDirection;
      },
      get sortKey(): string {
        return stateSolid.sortState.sortKey;
      },
      get visible(): readonly DomainTypes.Note[] {
        return viewSolid.visible;
      },
    };
  },
  pickerMountPropertiesSolid = function pickerMountPropertiesSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    referencesSolid: PickerReferences,
  ): PickerMountProperties {
    return {
      get embedded(): boolean {
        return propertiesSolid.embedded ?? false;
      },
      filterBarRef: referencesSolid.filterBarReference,
      get onClose(): () => void {
        return propertiesSolid.onClose;
      },
      panelRef: referencesSolid.panelReference,
    };
  },
  showcaseNotePickerViewModuleSolid = {
    addedNoteIds: addedNoteIdsSolid,
    loadNotesForCollections: loadNotesForCollectionsSolid,
    pickerListOptions: pickerListOptionsSolid,
    pickerMountProperties: pickerMountPropertiesSolid,
    pickerViewFrom: pickerViewFromSolid,
  };

export default showcaseNotePickerViewModuleSolid;
