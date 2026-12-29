/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-declarations-before-early-exit, unicorn-js/prefer-smaller-scope, unicorn/no-null -- The showcase-note-picker-hooks module keeps the ported React structure and co-located handlers. */
import { createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import type { TableFilterBarHandle } from "./table-filter-bar";
import showcaseNotePickerViewModule from "./showcase-note-picker-view";
import showcasePickerViewModule from "../lib/showcase-picker-view";
import useAsyncResource from "../lib/use-async-resource";
import useShowcasePickerList from "../lib/showcase-picker-list-model";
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
type PickerView = ShowcaseNotePickerTypes["PickerView"];
type PickerViewResult = ShowcaseNotePickerTypes["PickerViewResult"];
type PickerListStateOptions = ShowcaseNotePickerTypes["PickerListStateOptions"];
type PickerModel = ShowcaseNotePickerTypes["PickerModel"];

const { defaultPickerSortKey: defaultPickerSortKeySolid } =
    showcasePickerViewModule,
  {
    addedNoteIds: addedNoteIdsSolid,
    loadNotesForCollections: loadNotesForCollectionsSolid,
    pickerListOptions: pickerListOptionsSolid,
    pickerMountProperties: pickerMountPropertiesSolid,
    pickerViewFrom: pickerViewFromSolid,
  } = showcaseNotePickerViewModule,
  usePickerReferencesSolid =
    function usePickerReferencesSolid(): PickerReferences {
      const filterBarReference: LockedReferenceObject<TableFilterBarHandle | null> =
          { current: null },
        listReference: LockedReferenceObject<LockedHTMLDivElement | null> = {
          current: null,
        },
        panelReference: LockedReferenceObject<LockedHTMLDivElement | null> = {
          current: null,
        },
        selectAllReference: LockedReferenceObject<LockedHTMLInputElement | null> =
          { current: null };
      return {
        filterBarReference,
        listReference,
        panelReference,
        selectAllReference,
      };
    },
  usePickerConditionsSolid =
    function usePickerConditionsSolid(): PickerConditionsState {
      const [conditionsSignal, setConditions] = createSignal<
        readonly DomainTypes.FilterCondition[]
      >([]);
      return {
        get conditions(): readonly DomainTypes.FilterCondition[] {
          return conditionsSignal();
        },
        onConditionsChange: setConditions,
      };
    },
  usePickerSortSolid = function usePickerSortSolid(): PickerSortState {
    const [sortKeySignal, setSortKey] = createSignal(defaultPickerSortKeySolid),
      [sortDirectionSignal, setSortDirection] =
        createSignal<DomainTypes.SortDirection>("asc"),
      toggleSortSolid = function toggleSortSolid(keySolid: string): void {
        const currentKeySolid = sortKeySignal(),
          currentDirectionSolid = sortDirectionSignal();
        if (currentKeySolid !== keySolid) {
          setSortKey(keySolid);
          setSortDirection("asc");
          return;
        }
        if (currentDirectionSolid === "asc") {
          setSortDirection("desc");
          return;
        }
        setSortKey(defaultPickerSortKeySolid);
        setSortDirection("asc");
      };
    return {
      get sortDirection(): DomainTypes.SortDirection {
        return sortDirectionSignal();
      },
      get sortKey(): string {
        return sortKeySignal();
      },
      toggleSort: toggleSortSolid,
    };
  },
  usePickerActionsStateSolid =
    function usePickerActionsStateSolid(): PickerActionsState {
      const [busySignal, setBusy] = createSignal(false),
        [addErrorSignal, setAddError] = createSignal("");
      return {
        get addError(): string {
          return addErrorSignal();
        },
        get busy(): boolean {
          return busySignal();
        },
        setAddError,
        setBusy,
      };
    },
  usePickerStateSolid = function usePickerStateSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
  ): PickerState {
    const referencesSolid = usePickerReferencesSolid(),
      conditionsStateSolid = usePickerConditionsSolid(),
      sortStateSolid = usePickerSortSolid(),
      actionsStateSolid = usePickerActionsStateSolid();
    useShowcasePickerMount(
      pickerMountPropertiesSolid(propertiesSolid, referencesSolid),
    );
    return {
      actionsState: actionsStateSolid,
      conditionsState: conditionsStateSolid,
      references: referencesSolid,
      sortState: sortStateSolid,
    };
  },
  usePickerNotesSolid = function usePickerNotesSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
  ): PickerNotesState {
    const collectionKeySolid = createMemo((): string =>
        (propertiesSolid.collections ?? [])
          .map((collectionSolid) => collectionSolid.id)
          .join(","),
      ),
      loaderSolid = async function loaderSolid(): Promise<
        readonly DomainTypes.Note[] | undefined
      > {
        const collectionsSolid = propertiesSolid.collections ?? [];
        const loadedNotesSolid =
          await loadNotesForCollectionsSolid(collectionsSolid);
        return loadedNotesSolid;
      },
      notesStateSolid = useAsyncResource<readonly DomainTypes.Note[]>(
        loaderSolid,
        (): readonly unknown[] => [collectionKeySolid()],
        {
          errorFallback: "Could not load notes.",
          initial: [],
        },
      );
    return notesStateSolid;
  },
  usePickerSourcesSolid = function usePickerSourcesSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
  ): PickerSources {
    const notesStateSolid = usePickerNotesSolid(propertiesSolid),
      addedIdsSolid = createMemo((): Readonly<Set<number>> =>
        addedNoteIdsSolid(propertiesSolid.node),
      );
    return {
      get addedIds(): Readonly<Set<number>> {
        return addedIdsSolid();
      },
      notesState: notesStateSolid,
    };
  },
  usePickerViewStateSolid = function usePickerViewStateSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    sourcesSolid: PickerSources,
    stateSolid: PickerState,
  ): PickerViewResult {
    const viewMemoSolid = createMemo((): PickerView =>
        pickerViewFromSolid(propertiesSolid, sourcesSolid, stateSolid),
      ),
      viewSolid: PickerView = {
        get availableNotes(): readonly DomainTypes.Note[] {
          return viewMemoSolid().availableNotes;
        },
        get catalogFinder(): boolean {
          return viewMemoSolid().catalogFinder;
        },
        get tagNames(): readonly string[] {
          return viewMemoSolid().tagNames;
        },
        get visible(): readonly DomainTypes.Note[] {
          return viewMemoSolid().visible;
        },
      },
      selectionSolid = useShowcasePickerSelection({
        get addedIds(): Readonly<Set<number>> {
          return sourcesSolid.addedIds;
        },
        selectAllRef: stateSolid.references.selectAllReference,
        get singleSelect(): boolean {
          return propertiesSolid.singleSelect ?? false;
        },
        get visible(): readonly DomainTypes.Note[] {
          return viewSolid.visible;
        },
      });
    return { selection: selectionSolid, view: viewSolid };
  },
  usePickerListStateSolid = function usePickerListStateSolid(
    optionsSolid: PickerListStateOptions,
  ): ReturnType<typeof useShowcasePickerList> {
    const resetKeySolid = createMemo((): string => {
      const conditionsSolid = optionsSolid.conditions;
      return `${optionsSolid.sortKey}|${optionsSolid.sortDirection}|${JSON.stringify(
        conditionsSolid,
      )}`;
    });
    return useShowcasePickerList({
      get addedIds(): Readonly<Set<number>> {
        return optionsSolid.addedIds;
      },
      filterBarRef: optionsSolid.filterBarRef,
      listRef: optionsSolid.listRef,
      get resetKey(): string {
        return resetKeySolid();
      },
      get visible(): readonly DomainTypes.Note[] {
        return optionsSolid.visible;
      },
    });
  },
  useShowcaseNotePickerModelSolid = function useShowcaseNotePickerModelSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
  ): PickerModel {
    const sourcesSolid = usePickerSourcesSolid(propertiesSolid),
      stateSolid = usePickerStateSolid(propertiesSolid),
      { selection: selectionSolid, view: viewSolid } = usePickerViewStateSolid(
        propertiesSolid,
        sourcesSolid,
        stateSolid,
      ),
      listSolid = usePickerListStateSolid(
        pickerListOptionsSolid(sourcesSolid, stateSolid, viewSolid),
      );
    return {
      list: listSolid,
      selection: selectionSolid,
      sources: sourcesSolid,
      state: stateSolid,
      view: viewSolid,
    };
  };

export default useShowcaseNotePickerModelSolid;
