/* oxlint-disable eslint/max-lines, typescript/prefer-readonly-parameter-types -- All notes route model, query actions and slideshow navigation stay in one hook module; Solid router location and navigation handles are mutable by contract. */
import { type Accessor, createMemo } from "solid-js";
import { useLocation, useNavigate } from "@solidjs/router";
import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "./all-notes-columns";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

interface SavedSort {
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface RouteSearchState {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly hasRouteSort: boolean;
  readonly rawCollection: number;
  readonly routeSortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface SlideshowHash {
  readonly noteId: number;
  readonly previewKind: string | undefined;
}

interface PreviewTarget {
  readonly itemIndex: number;
  readonly noteIndex: number;
}

interface ResolveSortStateOptions {
  readonly dirParam: string | undefined;
  readonly hasRouteSort: boolean;
  readonly routeSortKey: string | undefined;
  readonly savedSort: SavedSort;
}

interface PreviewMoveOptions {
  readonly offset: number;
  readonly previewKind: string;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly { readonly id: number }[];
}

interface PreviewStepOptions {
  readonly direction: PreviewDirection;
  readonly itemIndex: number;
  readonly noteIndex: number;
  readonly remainingSteps: number;
  readonly visibleCount: number;
}

interface PendingSearch {
  readonly baseKey: string;
  readonly search: string;
}

interface RouteLocationSnapshot {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface PendingSearchState {
  readonly get: () => PendingSearch | undefined;
  readonly set: (pending: PendingSearch | undefined) => void;
}

interface UseAllNotesRouteOptions {
  readonly savedSort: Accessor<SavedSort>;
  readonly setSavedSort: (sort: SavedSort) => void;
}

interface AllNotesRoute {
  readonly changeSlideshowIndex: (
    updater: number | ((current: number) => number),
    notes: readonly { readonly id: number }[],
  ) => void;
  readonly clearSortParam: () => void;
  readonly conditions: Accessor<readonly DomainTypes.FilterCondition[]>;
  readonly handleApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly handleChangeSlideshowIndex: (
    updater: number | ((current: number) => number),
    notes: readonly { readonly id: number }[],
  ) => void;
  readonly handleClearFilters: () => void;
  readonly handleClosePreview: (noteId: number) => void;
  readonly handleCloseSlideshow: (
    location?: Readonly<RouteLocationSnapshot>,
  ) => void;
  readonly handleCollectionChange: (value: string) => void;
  readonly handleConditionsChange: (
    updater: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly handleOpenPreview: (noteId: number, kind: string) => void;
  readonly handleResetView: () => void;
  readonly handleSort: (key: string) => void;
  readonly jumpPreview: (
    edge: "start" | "end",
    notes: readonly { readonly id: number }[],
  ) => boolean;
  readonly jumpToPreview: (
    position: number,
    notes: readonly { readonly id: number }[],
  ) => void;
  readonly movePreview: (
    offset: number,
    notes: readonly { readonly id: number }[],
  ) => void;
  readonly openSlideshow: (noteId: number) => void;
  readonly previewKind: () => string | undefined;
  readonly rawCollection: () => number;
  readonly slideshowActive: () => boolean;
  readonly slideshowNoteId: () => number | undefined;
  readonly sortDirection: () => DomainTypes.SortDirection;
  readonly sortKey: () => string | undefined;
}

interface AllNotesRouteContext {
  readonly location: Readonly<RouteLocation>;
  readonly navigate: Navigate;
  readonly options: UseAllNotesRouteOptions;
  readonly pendingSearch: PendingSearchState;
  readonly searchState: Accessor<RouteSearchState>;
  readonly slideshow: Accessor<SlideshowHash | undefined>;
}

type PreviewDirection = -1 | 1;
type RouteLocation = ReturnType<typeof useLocation>;
type Navigate = ReturnType<typeof useNavigate>;
type RouteSortState = Pick<
  RouteSearchState,
  "hasRouteSort" | "routeSortKey" | "sortDirection" | "sortKey"
>;
type SearchTransform = (parameters: Readonly<URLSearchParams>) => void;
type QueryState = Pick<
  AllNotesRoute,
  "conditions" | "rawCollection" | "sortDirection" | "sortKey"
>;
type QueryActions = Pick<
  AllNotesRoute,
  | "clearSortParam"
  | "handleApplyTagFilter"
  | "handleClearFilters"
  | "handleCollectionChange"
  | "handleConditionsChange"
  | "handleResetView"
  | "handleSort"
>;
type SlideshowState = Pick<
  AllNotesRoute,
  "previewKind" | "slideshowActive" | "slideshowNoteId"
>;
type SlideshowActions = Pick<
  AllNotesRoute,
  | "changeSlideshowIndex"
  | "handleChangeSlideshowIndex"
  | "handleClosePreview"
  | "handleCloseSlideshow"
  | "handleOpenPreview"
  | "jumpPreview"
  | "jumpToPreview"
  | "movePreview"
  | "openSlideshow"
>;

const { allNotesDefaultSortKey } = allNotesColumnsModule,
  { validSortKeys } = tableColumnsModule,
  { addTagCondition, parseConditionsParam, serializeConditions } =
    noteViewModule,
  previewKinds = ["front", "back"] as const,
  previewKindValues: readonly string[] = previewKinds,
  slideshowPattern =
    /^#slideshow\/(?<noteId>\d+)(?:\/preview\/(?<previewKind>front|back))?$/,
  normalizeSortKey = function normalizeSortKey(
    raw: string | undefined,
  ): string | undefined {
    if (raw === allNotesDefaultSortKey) {
      return raw;
    }
    if (raw !== undefined && validSortKeys.has(raw)) {
      return raw;
    }
    return undefined;
  },
  parseSlideshowHash = function parseSlideshowHash(
    hash: string | undefined,
  ): SlideshowHash | undefined {
    const match = slideshowPattern.exec(hash ?? ""),
      groups = match?.groups;
    if (groups === undefined) {
      return undefined;
    }
    return {
      noteId: Number(groups.noteId),
      previewKind: groups.previewKind,
    };
  },
  resolveRouteSortDirection = function resolveRouteSortDirection(
    routeSortKey: string | undefined,
    directionParameter: string | undefined,
  ): DomainTypes.SortDirection {
    if (
      routeSortKey !== undefined &&
      routeSortKey !== "" &&
      directionParameter === "desc"
    ) {
      return "desc";
    }
    return "asc";
  },
  resolveSortState = function resolveSortState(
    options: ResolveSortStateOptions,
  ): Pick<RouteSearchState, "sortDirection" | "sortKey"> {
    if (!options.hasRouteSort) {
      return {
        sortDirection: options.savedSort.sortDirection,
        sortKey: options.savedSort.sortKey,
      };
    }
    return {
      sortDirection: resolveRouteSortDirection(
        options.routeSortKey,
        options.dirParam,
      ),
      sortKey: options.routeSortKey,
    };
  },
  routeSortFor = function routeSortFor(
    parameters: Readonly<URLSearchParams>,
    savedSort: SavedSort,
  ): RouteSortState {
    const hasRouteSort = parameters.has("sort"),
      routeSortKey = normalizeSortKey(parameters.get("sort") ?? undefined),
      sort = resolveSortState({
        dirParam: parameters.get("dir") ?? undefined,
        hasRouteSort,
        routeSortKey,
        savedSort,
      });
    return {
      hasRouteSort,
      routeSortKey,
      sortDirection: sort.sortDirection,
      sortKey: sort.sortKey,
    };
  },
  routeSearchState = function routeSearchState(
    search: string,
    savedSort: SavedSort,
  ): RouteSearchState {
    const parameters = new URLSearchParams(search),
      sort = routeSortFor(parameters, savedSort);
    return {
      conditions: parseConditionsParam(parameters.get("fc")),
      hasRouteSort: sort.hasRouteSort,
      rawCollection: Number(parameters.get("collection") ?? Number.NaN),
      routeSortKey: sort.routeSortKey,
      sortDirection: sort.sortDirection,
      sortKey: sort.sortKey,
    };
  },
  nextSortState = function nextSortState(
    key: string,
    currentKey: string | undefined,
    currentDirection: DomainTypes.SortDirection,
  ): SavedSort {
    if (currentKey !== key) {
      return { sortDirection: "asc", sortKey: key };
    }
    if (currentDirection === "asc") {
      return { sortDirection: "desc", sortKey: key };
    }
    return { sortDirection: "asc", sortKey: undefined };
  },
  previewDirection = function previewDirection(
    offset: number,
  ): PreviewDirection {
    if (offset > 0) {
      return 1;
    }
    return -1;
  },
  initialPreviewItemIndex = function initialPreviewItemIndex(
    previewKind: string,
    direction: PreviewDirection,
  ): number {
    const index = previewKindValues.indexOf(previewKind);
    if (index !== -1) {
      return index;
    }
    if (direction > 0) {
      return -1;
    }
    return previewKinds.length;
  },
  edgePreviewItemIndex = function edgePreviewItemIndex(
    direction: PreviewDirection,
  ): number {
    if (direction > 0) {
      return 0;
    }
    return previewKinds.length - 1;
  },
  advancePreviewStep = function advancePreviewStep(
    target: PreviewTarget,
    direction: PreviewDirection,
    visibleCount: number,
  ): PreviewTarget {
    const nextItem = target.itemIndex + direction;
    if (nextItem >= 0 && nextItem < previewKinds.length) {
      return { itemIndex: nextItem, noteIndex: target.noteIndex };
    }
    return {
      itemIndex: edgePreviewItemIndex(direction),
      noteIndex: (target.noteIndex + direction + visibleCount) % visibleCount,
    };
  },
  advancePreviewTarget = function advancePreviewTarget({
    direction,
    itemIndex,
    noteIndex,
    remainingSteps: initialSteps,
    visibleCount,
  }: PreviewStepOptions): PreviewTarget {
    let target: PreviewTarget = { itemIndex, noteIndex },
      remainingSteps = initialSteps;
    while (remainingSteps > 0) {
      target = advancePreviewStep(target, direction, visibleCount);
      remainingSteps -= 1;
    }
    return target;
  },
  previewMoveTarget = function previewMoveTarget(
    options: PreviewMoveOptions,
  ): PreviewTarget | undefined {
    if (
      options.slideshowIndex < 0 ||
      options.visibleNotes.length === 0 ||
      options.offset === 0
    ) {
      return undefined;
    }
    const direction = previewDirection(options.offset),
      itemIndex = initialPreviewItemIndex(options.previewKind, direction);
    return advancePreviewTarget({
      direction,
      itemIndex,
      noteIndex: options.slideshowIndex,
      remainingSteps: Math.abs(options.offset),
      visibleCount: options.visibleNotes.length,
    });
  },
  createPendingSearchState =
    function createPendingSearchState(): PendingSearchState {
      const state: { pending?: PendingSearch } = {};
      return {
        get: (): PendingSearch | undefined => state.pending,
        set: (value: PendingSearch | undefined): void => {
          state.pending = value;
        },
      };
    },
  currentBaseKey = function currentBaseKey(
    location: Readonly<RouteLocationSnapshot>,
  ): string {
    return `${location.pathname}${location.search}`;
  },
  currentSearchFor = function currentSearchFor(
    context: AllNotesRouteContext,
    location: Readonly<RouteLocationSnapshot> = context.location,
  ): string {
    const baseKey = currentBaseKey(location),
      pending = context.pendingSearch.get();
    if (pending?.baseKey === baseKey) {
      return pending.search;
    }
    return location.search;
  },
  searchSuffix = function searchSuffix(query: string): string {
    if (query === "") {
      return "";
    }
    return `?${query}`;
  },
  transformedSearch = function transformedSearch(
    transform: SearchTransform,
    currentSearch: string,
  ): string {
    const parameters = new URLSearchParams(currentSearch);
    transform(parameters);
    return searchSuffix(parameters.toString());
  },
  navigateWithSearch = function navigateWithSearch(
    context: AllNotesRouteContext,
    nextSearch: string,
  ): void {
    context.navigate(
      `${context.location.pathname}${nextSearch}${context.location.hash}`,
      { replace: true, scroll: false },
    );
  },
  replaceSearch = function replaceSearch(
    context: AllNotesRouteContext,
    transform: SearchTransform,
  ): void {
    const nextSearch = transformedSearch(transform, currentSearchFor(context));
    context.pendingSearch.set({
      baseKey: currentBaseKey(context.location),
      search: nextSearch,
    });
    navigateWithSearch(context, nextSearch);
  },
  navigateHash = function navigateHash(
    context: AllNotesRouteContext,
    hash: string,
    isReplace: boolean,
  ): void {
    const query = currentSearchFor(context);
    context.navigate(`${context.location.pathname}${query}${hash}`, {
      replace: isReplace,
      scroll: false,
    });
  },
  deleteParameters = function deleteParameters(
    names: readonly string[],
  ): SearchTransform {
    return function deleteSearchParameters(
      parameters: Readonly<URLSearchParams>,
    ): void {
      for (const name of names) {
        parameters.delete(name);
      }
    };
  },
  collectionTransform = function collectionTransform(
    value: string,
  ): SearchTransform {
    return function updateCollection(
      parameters: Readonly<URLSearchParams>,
    ): void {
      if (value === "") {
        parameters.delete("collection");
        return;
      }
      parameters.set("collection", value);
    };
  },
  sortTransform = function sortTransform(next: SavedSort): SearchTransform {
    return function updateSort(parameters: Readonly<URLSearchParams>): void {
      if (next.sortKey === undefined) {
        parameters.delete("sort");
        parameters.delete("dir");
        return;
      }
      parameters.set("sort", next.sortKey);
      parameters.set("dir", next.sortDirection);
    };
  },
  resolveConditions = function resolveConditions(
    updater: TableViewTypes.ConditionsUpdater,
    currentConditions: readonly DomainTypes.FilterCondition[],
  ): readonly DomainTypes.FilterCondition[] {
    if (typeof updater === "function") {
      return updater(currentConditions);
    }
    return updater;
  },
  replaceConditions = function replaceConditions(
    parameters: Readonly<URLSearchParams>,
    nextConditions: readonly DomainTypes.FilterCondition[],
  ): void {
    if (nextConditions.length > 0) {
      parameters.set("fc", serializeConditions(nextConditions));
      return;
    }
    parameters.delete("fc");
  },
  conditionsTransform = function conditionsTransform(
    updater: TableViewTypes.ConditionsUpdater,
  ): SearchTransform {
    return function updateConditions(
      parameters: Readonly<URLSearchParams>,
    ): void {
      const currentConditions = parseConditionsParam(
          parameters.get("fc") ?? "",
        ),
        nextConditions = resolveConditions(updater, currentConditions);
      replaceConditions(parameters, nextConditions);
    };
  },
  tagFilterUpdater = function tagFilterUpdater(
    tagName: string,
    isReplace: boolean,
  ): (
    current: readonly DomainTypes.FilterCondition[],
  ) => readonly DomainTypes.FilterCondition[] {
    return function applyTagFilter(
      currentConditions: readonly DomainTypes.FilterCondition[],
    ): readonly DomainTypes.FilterCondition[] {
      return addTagCondition(currentConditions, tagName, {
        replace: isReplace,
      });
    };
  },
  clearSortParameter = function clearSortParameter(
    context: AllNotesRouteContext,
  ): void {
    replaceSearch(context, deleteParameters(["sort", "dir"]));
  },
  handleClearFilters = function handleClearFilters(
    context: AllNotesRouteContext,
  ): void {
    replaceSearch(context, deleteParameters(["collection", "fc"]));
  },
  handleCollectionChange = function handleCollectionChange(
    context: AllNotesRouteContext,
    value: string,
  ): void {
    replaceSearch(context, collectionTransform(value));
  },
  handleConditionsChange = function handleConditionsChange(
    context: AllNotesRouteContext,
    updater: TableViewTypes.ConditionsUpdater,
  ): void {
    replaceSearch(context, conditionsTransform(updater));
  },
  handleApplyTagFilter = function handleApplyTagFilter(
    context: AllNotesRouteContext,
    tagName: string,
    { replace: isReplace = false }: { readonly replace?: boolean } = {},
  ): void {
    replaceSearch(
      context,
      conditionsTransform(tagFilterUpdater(tagName, isReplace)),
    );
  },
  handleResetView = function handleResetView(
    context: AllNotesRouteContext,
  ): void {
    context.options.setSavedSort({ sortDirection: "asc", sortKey: undefined });
    replaceSearch(
      context,
      deleteParameters(["collection", "fc", "sort", "dir"]),
    );
  },
  handleSort = function handleSort(
    context: AllNotesRouteContext,
    key: string,
  ): void {
    const next = nextSortState(
      key,
      context.searchState().sortKey,
      context.searchState().sortDirection,
    );
    context.options.setSavedSort(next);
    replaceSearch(context, sortTransform(next));
  },
  createQueryState = function createQueryState(
    context: AllNotesRouteContext,
  ): QueryState {
    const conditions = createMemo(() => context.searchState().conditions),
      rawCollection = function rawCollection(): number {
        return context.searchState().rawCollection;
      },
      sortDirection = function sortDirection(): DomainTypes.SortDirection {
        return context.searchState().sortDirection;
      },
      sortKey = function sortKey(): string | undefined {
        return context.searchState().sortKey;
      };
    return { conditions, rawCollection, sortDirection, sortKey };
  },
  createQueryActions = function createQueryActions(
    context: AllNotesRouteContext,
  ): QueryActions {
    return {
      clearSortParam: clearSortParameter.bind(undefined, context),
      handleApplyTagFilter: handleApplyTagFilter.bind(undefined, context),
      handleClearFilters: handleClearFilters.bind(undefined, context),
      handleCollectionChange: handleCollectionChange.bind(undefined, context),
      handleConditionsChange: handleConditionsChange.bind(undefined, context),
      handleResetView: handleResetView.bind(undefined, context),
      handleSort: handleSort.bind(undefined, context),
    };
  },
  createQueryResult = function createQueryResult(
    context: AllNotesRouteContext,
  ): QueryActions & QueryState {
    return { ...createQueryActions(context), ...createQueryState(context) };
  },
  slideshowIndexFor = function slideshowIndexFor(
    notes: readonly { readonly id: number }[],
    slideshow: SlideshowHash | undefined,
  ): number {
    const id = slideshow?.noteId;
    if (id === undefined) {
      return -1;
    }
    return notes.findIndex((note) => note.id === id);
  },
  isPreviewActive = function isPreviewActive(
    slideshow: SlideshowHash | undefined,
    notes: readonly { readonly id: number }[],
  ): boolean {
    return (
      slideshow?.noteId !== undefined &&
      slideshow.previewKind !== undefined &&
      slideshow.previewKind !== "" &&
      notes.length > 0
    );
  },
  previewHashFor = function previewHashFor(
    notes: readonly { readonly id: number }[],
    target: PreviewTarget,
  ): string {
    return `#slideshow/${String(notes[target.noteIndex].id)}/preview/${previewKinds[target.itemIndex]}`;
  },
  resolveIndexUpdater = function resolveIndexUpdater(
    updater: number | ((current: number) => number),
    index: number,
  ): number {
    if (typeof updater === "function") {
      return updater(index);
    }
    return updater;
  },
  changeSlideshowIndex = function changeSlideshowIndex(
    context: AllNotesRouteContext,
    updater: number | ((current: number) => number),
    notes: readonly { readonly id: number }[],
  ): void {
    const index = slideshowIndexFor(notes, context.slideshow());
    if (index < 0) {
      return;
    }
    {
      const raw = resolveIndexUpdater(updater, index),
        bounded = ((raw % notes.length) + notes.length) % notes.length;
      navigateHash(context, `#slideshow/${String(notes[bounded].id)}`, true);
    }
  },
  movePreview = function movePreview(
    context: AllNotesRouteContext,
    offset: number,
    notes: readonly { readonly id: number }[],
  ): void {
    if (!isPreviewActive(context.slideshow(), notes)) {
      return;
    }
    const target = previewMoveTarget({
      offset,
      previewKind: context.slideshow()?.previewKind ?? "",
      slideshowIndex: slideshowIndexFor(notes, context.slideshow()),
      visibleNotes: notes,
    });
    if (target !== undefined) {
      navigateHash(context, previewHashFor(notes, target), true);
    }
  },
  jumpToPreview = function jumpToPreview(
    context: AllNotesRouteContext,
    position: number,
    notes: readonly { readonly id: number }[],
  ): void {
    if (!isPreviewActive(context.slideshow(), notes) || notes.length === 0) {
      return;
    }
    const perNote = previewKinds.length,
      target = Math.min(Math.max(position, 1), notes.length * perNote),
      noteIndex = Math.floor((target - 1) / perNote),
      itemIndex = (target - 1) % perNote;
    navigateHash(
      context,
      previewHashFor(notes, { itemIndex, noteIndex }),
      true,
    );
  },
  edgeNoteIndex = function edgeNoteIndex(
    edge: "start" | "end",
    notes: readonly { readonly id: number }[],
  ): number {
    if (edge === "start") {
      return 0;
    }
    return notes.length - 1;
  },
  edgeItemIndex = function edgeItemIndex(edge: "start" | "end"): number {
    if (edge === "start") {
      return 0;
    }
    return previewKinds.length - 1;
  },
  isSamePreview = function isSamePreview(
    current: SlideshowHash | undefined,
    nextId: number,
    nextKind: string | undefined,
  ): boolean {
    return current?.noteId === nextId && current.previewKind === nextKind;
  },
  canJumpPreview = function canJumpPreview(
    context: AllNotesRouteContext,
    notes: readonly { readonly id: number }[],
  ): boolean {
    return isPreviewActive(context.slideshow(), notes) && notes.length > 0;
  },
  doesJumpPreview = function doesJumpPreview(
    context: AllNotesRouteContext,
    edge: "start" | "end",
    notes: readonly { readonly id: number }[],
  ): boolean {
    if (!canJumpPreview(context, notes)) {
      return false;
    }
    const noteIndex = edgeNoteIndex(edge, notes),
      itemIndex = edgeItemIndex(edge),
      nextId = notes[noteIndex].id,
      current = context.slideshow(),
      target = previewHashFor(notes, { itemIndex, noteIndex });
    if (isSamePreview(current, nextId, previewKinds[itemIndex])) {
      return false;
    }
    navigateHash(context, target, true);
    return true;
  },
  openSlideshow = function openSlideshow(
    context: AllNotesRouteContext,
    noteId: number,
  ): void {
    navigateHash(context, `#slideshow/${String(noteId)}`, false);
  },
  handleClosePreview = function handleClosePreview(
    context: AllNotesRouteContext,
    noteId: number,
  ): void {
    navigateHash(context, `#slideshow/${String(noteId)}`, true);
  },
  handleCloseSlideshow = function handleCloseSlideshow(
    context: AllNotesRouteContext,
    location: Readonly<RouteLocationSnapshot> = context.location,
  ): void {
    const query = currentSearchFor(context, location);
    context.navigate(`${location.pathname}${query}`, {
      replace: true,
      scroll: false,
    });
  },
  handleOpenPreview = function handleOpenPreview(
    context: AllNotesRouteContext,
    noteId: number,
    kind: string,
  ): void {
    navigateHash(
      context,
      `#slideshow/${String(noteId)}/preview/${kind}`,
      false,
    );
  },
  createSlideshowState = function createSlideshowState(
    context: AllNotesRouteContext,
  ): SlideshowState {
    const previewKind = function previewKind(): string | undefined {
        return context.slideshow()?.previewKind;
      },
      isSlideshowActive = function isSlideshowActive(): boolean {
        return context.slideshow()?.noteId !== undefined;
      },
      slideshowNoteId = function slideshowNoteId(): number | undefined {
        return context.slideshow()?.noteId;
      };
    return {
      previewKind,
      slideshowActive: isSlideshowActive,
      slideshowNoteId,
    };
  },
  createSlideshowActions = function createSlideshowActions(
    context: AllNotesRouteContext,
  ): SlideshowActions {
    return {
      changeSlideshowIndex: changeSlideshowIndex.bind(undefined, context),
      handleChangeSlideshowIndex: changeSlideshowIndex.bind(undefined, context),
      handleClosePreview: handleClosePreview.bind(undefined, context),
      handleCloseSlideshow: handleCloseSlideshow.bind(undefined, context),
      handleOpenPreview: handleOpenPreview.bind(undefined, context),
      jumpPreview: doesJumpPreview.bind(undefined, context),
      jumpToPreview: jumpToPreview.bind(undefined, context),
      movePreview: movePreview.bind(undefined, context),
      openSlideshow: openSlideshow.bind(undefined, context),
    };
  },
  createSlideshowResult = function createSlideshowResult(
    context: AllNotesRouteContext,
  ): SlideshowActions & SlideshowState {
    return {
      ...createSlideshowActions(context),
      ...createSlideshowState(context),
    };
  },
  createAllNotesRoute = function createAllNotesRoute(
    context: AllNotesRouteContext,
  ): AllNotesRoute {
    return {
      ...createQueryResult(context),
      ...createSlideshowResult(context),
    };
  },
  useAllNotesRoute = function useAllNotesRoute(
    options: UseAllNotesRouteOptions,
  ): AllNotesRoute {
    const location = useLocation(),
      navigate = useNavigate(),
      searchState = createMemo(() =>
        routeSearchState(location.search, options.savedSort()),
      ),
      slideshow = createMemo(() => parseSlideshowHash(location.hash));
    return createAllNotesRoute({
      location,
      navigate,
      options,
      pendingSearch: createPendingSearchState(),
      searchState,
      slideshow,
    });
  },
  allNotesRouteModule = {
    nextSortState,
    normalizeSortKey,
    parseSlideshowHash,
    previewMoveTarget,
    resolveSortState,
    routeSearchState,
    useAllNotesRoute,
  };

export default allNotesRouteModule;
