import type DomainTypes from "../types/domain";
import type TableFindTypes from "./use-table-find-types";
import tableFindMatchesModule from "./table-find-matches";

type FindBaseState = TableFindTypes["FindBaseState"];
type FindIndices = TableFindTypes["FindIndices"];
type FindMatchesState = TableFindTypes["FindMatchesState"];
type FindOptions = TableFindTypes["FindOptions"];
type FindControlsScope<Options extends FindOptions = FindOptions> =
  TableFindTypes<Options>["FindControlsScope"];
type FindBarProperties = TableFindTypes["FindBarProperties"];
type FindResult = TableFindTypes["FindResult"];

interface FindControls {
  readonly close: () => void;
  readonly focusInput: () => void;
  readonly open: () => void;
  readonly reset: () => void;
  readonly searchAll: () => void;
  readonly step: (direction: number) => void;
}

type FindNavigationResult = Pick<
  FindResult,
  | "barProps"
  | "close"
  | "currentIndex"
  | "currentMatchId"
  | "inputRef"
  | "isOpen"
  | "open"
  | "searchAll"
  | "setQuery"
  | "step"
>;

type FindMatchResult = Pick<
  FindResult,
  | "canSearchAll"
  | "handleShortcut"
  | "marksByNoteId"
  | "matches"
  | "pending"
  | "query"
  | "queryActive"
  | "status"
>;

const { resolveCurrentIndex, resolveCurrentMatchId } = tableFindMatchesModule,
  getFindIndices = function getFindIndices(
    matches: readonly DomainTypes.Note[],
    currentId: number | undefined,
  ): FindIndices {
    const position = matches.findIndex((note) => note.id === currentId),
      currentIndex = resolveCurrentIndex(matches, position);
    return {
      currentIndex,
      currentMatchId: resolveCurrentMatchId(matches, currentIndex),
    };
  },
  createFindScope = function createFindScope<
    Options extends FindOptions = FindOptions,
  >(input: {
    readonly base: FindBaseState;
    readonly indices: FindIndices;
    readonly matchesState: FindMatchesState;
    readonly options: Options;
  }): FindControlsScope<Options> {
    return {
      base: input.base,
      indices: input.indices,
      matches: input.matchesState.matches,
      matchesState: input.matchesState,
      options: input.options,
    };
  },
  resetFind = function resetFind(base: FindBaseState): void {
    base.setQuery("");
    base.setCurrentId(undefined);
  },
  focusFindInput = function focusFindInput(base: FindBaseState): void {
    base.inputReference.current?.focus();
    base.inputReference.current?.select();
  },
  openFind = function openFind(base: FindBaseState): void {
    if (base.isOpen) {
      // A second Ctrl/Cmd+F keeps the query and lets the collector step it.
      focusFindInput(base);
      return;
    }
    base.setIsOpen(true);
    resetFind(base);
  },
  closeFind = function closeFind(scope: FindControlsScope): void {
    const noteId = scope.indices.currentMatchId;
    scope.base.setIsOpen(false);
    resetFind(scope.base);
    // Hand focus to the row find was last on, or let the screen pick its anchor.
    scope.options.onCloseFocus?.(noteId);
  },
  stepFind = function stepFind(
    scope: FindControlsScope,
    direction: number,
  ): void {
    if (scope.matches.length < 2) {
      return;
    }
    const from = Math.max(scope.indices.currentIndex, 0),
      next = (from + direction + scope.matches.length) % scope.matches.length;
    scope.base.setCurrentId(scope.matches[next].id);
  },
  searchAllFind = function searchAllFind(scope: FindControlsScope): void {
    // The fallback deliberately changes the view: the screen clears whatever
    // Hid the match and lets the reconcile effect land on the first match.
    scope.options.onSearchAll?.();
    scope.base.setCurrentId(undefined);
    focusFindInput(scope.base);
  },
  createFindNavigationControls = function createFindNavigationControls(
    scope: FindControlsScope,
  ): Pick<FindControls, "close" | "focusInput" | "open" | "reset"> {
    const { base } = scope;
    return {
      close: (): void => {
        closeFind(scope);
      },
      focusInput: (): void => {
        focusFindInput(base);
      },
      open: (): void => {
        openFind(base);
      },
      reset: (): void => {
        resetFind(base);
      },
    };
  },
  createFindSearchControls = function createFindSearchControls(
    scope: FindControlsScope,
  ): Pick<FindControls, "searchAll" | "step"> {
    return {
      searchAll: (): void => {
        searchAllFind(scope);
      },
      step: (direction): void => {
        stepFind(scope, direction);
      },
    };
  },
  createFindControls = function createFindControls(
    scope: FindControlsScope,
  ): FindControls {
    return {
      ...createFindNavigationControls(scope),
      ...createFindSearchControls(scope),
    };
  },
  getFindStatus = function getFindStatus(scope: FindControlsScope): string {
    if (!scope.matchesState.queryActive) {
      return "";
    }
    if (scope.matches.length > 0) {
      return ` · Find ${scope.indices.currentIndex + 1} of ${scope.matches.length}`;
    }
    return " · Find no matches";
  },
  createFindBarProperties = function createFindBarProperties(
    scope: FindControlsScope,
    controls: FindControls,
  ): FindBarProperties {
    return {
      canSearchAll: scope.matchesState.canSearchAll,
      currentIndex: scope.indices.currentIndex,
      filtersActive: scope.options.hasActiveFilters ?? false,
      inputRef: scope.base.inputReference,
      matchCount: scope.matches.length,
      onClose: controls.close,
      onQueryChange: scope.base.setQuery,
      onSearchAll: controls.searchAll,
      onStep: controls.step,
      pending: scope.matchesState.pending,
      query: scope.base.query,
    };
  },
  createFindNavigationResult = function createFindNavigationResult(
    scope: FindControlsScope,
    controls: FindControls,
  ): FindNavigationResult {
    return {
      barProps: createFindBarProperties(scope, controls),
      close: controls.close,
      currentIndex: scope.indices.currentIndex,
      currentMatchId: scope.indices.currentMatchId,
      inputRef: scope.base.inputReference,
      isOpen: scope.base.isOpen,
      open: controls.open,
      searchAll: controls.searchAll,
      setQuery: scope.base.setQuery,
      step: controls.step,
    };
  },
  createFindMatchResult = function createFindMatchResult(
    scope: FindControlsScope,
    doesHandleShortcut: (event: LockedDOMKeyboardEvent) => boolean,
  ): FindMatchResult {
    return {
      canSearchAll: scope.matchesState.canSearchAll,
      handleShortcut: doesHandleShortcut,
      marksByNoteId: scope.matchesState.marksByNoteId,
      matches: scope.matches,
      pending: scope.matchesState.pending,
      query: scope.base.query,
      queryActive: scope.matchesState.queryActive,
      status: getFindStatus(scope),
    };
  },
  createTableFindResult = function createTableFindResult(
    scope: FindControlsScope,
    controls: FindControls,
    doesHandleShortcut: (event: LockedDOMKeyboardEvent) => boolean,
  ): FindResult {
    return {
      ...createFindNavigationResult(scope, controls),
      ...createFindMatchResult(scope, doesHandleShortcut),
    };
  },
  useTableFindHelpersModule = {
    createFindControls,
    createFindScope,
    createTableFindResult,
    getFindIndices,
  };

export default useTableFindHelpersModule;
