import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import tableFindMatchesModule from "./table-find-matches";

interface FindBaseState {
  readonly currentId: number | undefined;
  readonly inputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly isOpen: boolean;
  readonly query: string;
  readonly setCurrentId: Dispatch<SetStateAction<number | undefined>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setQuery: Dispatch<SetStateAction<string>>;
}
interface FindIndices {
  readonly currentIndex: number;
  readonly currentMatchId: number | undefined;
}
interface FindMatchesState {
  readonly canSearchAll: boolean;
  readonly marksByNoteId: Readonly<
    Map<number, Readonly<Record<string, readonly string[]>>>
  >;
  readonly matches: readonly DomainTypes.Note[];
  readonly pending: boolean;
  readonly queryActive: boolean;
}

interface FindOptions {
  readonly hasActiveFilters?: boolean;
  readonly onCloseFocus?: (noteId: number | undefined) => void;
  readonly onSearchAll?: () => void;
}

interface FindControlsScope<Options extends FindOptions = FindOptions> {
  readonly base: FindBaseState;
  readonly indices: FindIndices;
  readonly matches: readonly DomainTypes.Note[];
  readonly matchesState: FindMatchesState;
  readonly options: Options;
}

interface FindControls {
  readonly close: () => void;
  readonly focusInput: () => void;
  readonly open: () => void;
  readonly reset: () => void;
  readonly searchAll: () => void;
  readonly step: (direction: number) => void;
}

interface FindBarProperties {
  readonly canSearchAll: boolean;
  readonly currentIndex: number;
  readonly filtersActive: boolean;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly matchCount: number;
  readonly onClose: () => void;
  readonly onQueryChange: Dispatch<SetStateAction<string>>;
  readonly onSearchAll: () => void;
  readonly onStep: (direction: number) => void;
  readonly pending: boolean;
  readonly query: string;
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

interface FindResult {
  readonly barProps: FindBarProperties;
  readonly canSearchAll: boolean;
  readonly close: () => void;
  readonly currentIndex: number;
  readonly currentMatchId: number | undefined;
  readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly isOpen: boolean;
  readonly marksByNoteId: Readonly<
    Map<number, Readonly<Record<string, readonly string[]>>>
  >;
  readonly matches: readonly DomainTypes.Note[];
  readonly open: () => void;
  readonly pending: boolean;
  readonly query: string;
  readonly queryActive: boolean;
  readonly searchAll: () => void;
  readonly setQuery: Dispatch<SetStateAction<string>>;
  readonly status: string;
  readonly step: (direction: number) => void;
}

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
