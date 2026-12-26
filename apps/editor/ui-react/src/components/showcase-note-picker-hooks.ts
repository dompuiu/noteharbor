"use no memo";

import { useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import type { TableFilterBarHandle } from "./table-filter-bar";
import showcaseNotePickerViewModule from "./showcase-note-picker-view";
import showcasePickerViewModule from "../lib/showcase-picker-view";
import useAsyncResource from "../lib/use-async-resource";
import useShowcasePickerList from "../lib/use-showcase-picker-list";
import useShowcasePickerMount from "./showcase-note-picker-mount";
import useShowcasePickerSelection from "../lib/use-showcase-picker-selection";

type ShowcaseNotePickerProperties =
  ShowcaseNotePickerTypes["ShowcaseNotePickerProperties"];
type PickerReferences = ShowcaseNotePickerTypes["PickerReferences"];
type PickerConditionsState = ShowcaseNotePickerTypes["PickerConditionsState"];
type PickerSortState = ShowcaseNotePickerTypes["PickerSortState"];
type PickerActionsState = ShowcaseNotePickerTypes["PickerActionsState"];
type PickerState = ShowcaseNotePickerTypes["PickerState"];
type PickerNotesState = ShowcaseNotePickerTypes["PickerNotesState"];
type PickerSources = ShowcaseNotePickerTypes["PickerSources"];
type PickerViewResult = ShowcaseNotePickerTypes["PickerViewResult"];
type PickerListStateOptions = ShowcaseNotePickerTypes["PickerListStateOptions"];
type PickerModel = ShowcaseNotePickerTypes["PickerModel"];

const { defaultPickerSortKey } = showcasePickerViewModule,
  {
    addedNoteIds,
    loadNotesForCollections,
    pickerListOptions,
    pickerMountProperties,
    pickerViewFrom,
  } = showcaseNotePickerViewModule,
  usePickerReferences = function usePickerReferences(): PickerReferences {
    const filterBarReference = useRef<TableFilterBarHandle | null>(null),
      listReference = useRef<HTMLDivElement | null>(null),
      panelReference = useRef<HTMLDivElement | null>(null),
      selectAllReference = useRef<HTMLInputElement | null>(null);
    return {
      filterBarReference,
      listReference,
      panelReference,
      selectAllReference,
    };
  },
  usePickerConditions = function usePickerConditions(): PickerConditionsState {
    const [conditions, setConditions] = useState<
      readonly DomainTypes.FilterCondition[]
    >([]);
    return { conditions, onConditionsChange: setConditions };
  },
  usePickerSort = function usePickerSort(): PickerSortState {
    const [sortKey, setSortKey] = useState(defaultPickerSortKey),
      [sortDirection, setSortDirection] =
        useState<DomainTypes.SortDirection>("asc"),
      toggleSort = function toggleSort(key: string): void {
        if (sortKey !== key) {
          setSortKey(key);
          setSortDirection("asc");
          return;
        }
        if (sortDirection === "asc") {
          setSortDirection("desc");
          return;
        }
        setSortKey(defaultPickerSortKey);
        setSortDirection("asc");
      };
    return { sortDirection, sortKey, toggleSort };
  },
  usePickerActionsState = function usePickerActionsState(): PickerActionsState {
    const [busy, setBusy] = useState(false),
      [addError, setAddError] = useState("");
    return { addError, busy, setAddError, setBusy };
  },
  usePickerState = function usePickerState(
    properties: ShowcaseNotePickerProperties,
  ): PickerState {
    const references = usePickerReferences(),
      conditionsState = usePickerConditions(),
      sortState = usePickerSort(),
      actionsState = usePickerActionsState();
    useShowcasePickerMount(pickerMountProperties(properties, references));
    return { actionsState, conditionsState, references, sortState };
  },
  createPickerNotesLoader = function createPickerNotesLoader(
    collections: readonly DomainTypes.Collection[],
  ): () => Promise<readonly DomainTypes.Note[] | undefined> {
    return async function load(): Promise<
      readonly DomainTypes.Note[] | undefined
    > {
      const loadedNotes = await loadNotesForCollections(collections);
      return loadedNotes;
    };
  },
  usePickerNotes = function usePickerNotes(
    collections: readonly DomainTypes.Collection[],
  ): PickerNotesState {
    const collectionKey = collections
      .map((collection) => collection.id)
      .join(",");
    return useAsyncResource<readonly DomainTypes.Note[]>(
      createPickerNotesLoader(collections),
      [collectionKey],
      {
        errorFallback: "Could not load notes.",
        initial: [],
      },
    );
  },
  usePickerSources = function usePickerSources(
    properties: ShowcaseNotePickerProperties,
  ): PickerSources {
    const collections = properties.collections ?? [],
      notesState = usePickerNotes(collections),
      addedIds = addedNoteIds(properties.node);
    return { addedIds, notesState };
  },
  usePickerViewState = function usePickerViewState(
    properties: ShowcaseNotePickerProperties,
    sources: PickerSources,
    state: PickerState,
  ): PickerViewResult {
    const view = pickerViewFrom(properties, sources, state);
    return {
      selection: useShowcasePickerSelection({
        addedIds: sources.addedIds,
        selectAllRef: state.references.selectAllReference,
        singleSelect: properties.singleSelect ?? false,
        visible: view.visible,
      }),
      view,
    };
  },
  usePickerListState = function usePickerListState(
    options: PickerListStateOptions,
  ): ReturnType<typeof useShowcasePickerList> {
    const resetKey = `${options.sortKey}|${options.sortDirection}|${JSON.stringify(
      options.conditions,
    )}`;
    return useShowcasePickerList({
      addedIds: options.addedIds,
      filterBarRef: options.filterBarRef,
      listRef: options.listRef,
      resetKey,
      visible: options.visible,
    });
  },
  useShowcaseNotePickerModel = function useShowcaseNotePickerModel(
    properties: ShowcaseNotePickerProperties,
  ): PickerModel {
    const sources = usePickerSources(properties),
      state = usePickerState(properties),
      { selection, view } = usePickerViewState(properties, sources, state),
      list = usePickerListState(pickerListOptions(sources, state, view));
    return { list, selection, sources, state, view };
  };

export default useShowcaseNotePickerModel;
