import {
  type Dispatch,
  type SetStateAction,
  useMemo,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import findHelpersModule from "./use-table-find-helpers";
import tableFindEffectsModule from "./table-find-effects";
import tableFindMatchesModule from "./table-find-matches";
import tableFindShortcutsModule from "./table-find-shortcuts";

interface UseTableFindOptions {
  readonly allRows: readonly DomainTypes.Note[];
  readonly hasActiveFilters?: boolean;
  readonly onCloseFocus?: (noteId: number | undefined) => void;
  readonly onRevealMatch?: (noteId: number) => void;
  readonly onSearchAll?: () => void;
  readonly resetKey?: unknown;
  readonly rows: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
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

interface UseTableFindResult {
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

interface FindControlsScope {
  readonly base: FindBaseState;
  readonly indices: FindIndices;
  readonly matches: readonly DomainTypes.Note[];
  readonly matchesState: FindMatchesState;
  readonly options: UseTableFindOptions;
}

// Find is a cursor over the painted view, not a filter: it owns an open flag,
// A deferred query, the matching notes and the current match. Both the Table
// Screen and the All notes screen use this one implementation; only the rows
// It walks and the wider scope for "Search all" differ.
const { useFindMatches } = tableFindMatchesModule,
  { useFindShortcutImpl } = tableFindShortcutsModule,
  {
    useFindInputFocus,
    useFindResetOnKeyChange,
    useFindRevealMatch,
    useReconcileFindCurrentId,
  } = tableFindEffectsModule,
  {
    createFindControls,
    createFindScope,
    createTableFindResult,
    getFindIndices,
  } = findHelpersModule,
  createFindScopeForOptions = function createFindScopeForOptions(
    options: UseTableFindOptions,
    base: FindBaseState,
    matchesState: FindMatchesState,
  ): FindControlsScope {
    const indices = getFindIndices(matchesState.matches, base.currentId);
    return createFindScope({ base, indices, matchesState, options });
  },
  useFindBaseState = function useFindBaseState(): FindBaseState {
    const inputReference = useRef<HTMLInputElement | null>(null),
      [isOpen, setIsOpen] = useState<boolean>(false),
      [query, setQuery] = useState<string>(""),
      [currentId, setCurrentId] = useState<number | undefined>();

    return {
      currentId,
      inputReference,
      isOpen,
      query,
      setCurrentId,
      setIsOpen,
      setQuery,
    };
  },
  useFindMatchesForTable = function useFindMatchesForTable(
    options: UseTableFindOptions,
    base: FindBaseState,
  ): FindMatchesState {
    const { allRows, hasActiveFilters, rows, searchColumns } = options,
      matchOptions = useMemo((): Parameters<typeof useFindMatches>[0] => {
        const result = {
          allRows,
          hasActiveFilters: hasActiveFilters ?? false,
          rows,
          searchColumns,
        };
        return result;
      }, [allRows, hasActiveFilters, rows, searchColumns]);
    return useFindMatches(matchOptions, base.isOpen, base.query);
  },
  useFindReconcileAndReveal = function useFindReconcileAndReveal(
    scope: FindControlsScope,
  ): void {
    useReconcileFindCurrentId({
      currentId: scope.base.currentId,
      isOpen: scope.base.isOpen,
      matches: scope.matches,
      setCurrentId: scope.base.setCurrentId,
    });
    useFindRevealMatch({
      currentIndex: scope.indices.currentIndex,
      currentMatchId: scope.indices.currentMatchId,
      isOpen: scope.base.isOpen,
      onRevealMatch: scope.options.onRevealMatch,
    });
  },
  useFindFocusAndReset = function useFindFocusAndReset(
    scope: FindControlsScope,
  ): void {
    useFindInputFocus(scope.base.isOpen, scope.base.inputReference);
    // Find belongs to one view; All notes passes no key and keeps it across
    // Scope changes.
    useFindResetOnKeyChange({
      resetKey: scope.options.resetKey,
      setCurrentId: scope.base.setCurrentId,
      setIsOpen: scope.base.setIsOpen,
      setQuery: scope.base.setQuery,
    });
  },
  useTableFind = function useTableFind(
    options: UseTableFindOptions,
  ): UseTableFindResult {
    const base = useFindBaseState(),
      matchesState = useFindMatchesForTable(options, base),
      scope = createFindScopeForOptions(options, base, matchesState),
      controls = createFindControls(scope),
      handleShortcut = useFindShortcutImpl({
        close: controls.close,
        isOpen: base.isOpen,
        open: controls.open,
        step: controls.step,
      });
    useFindReconcileAndReveal(scope);
    useFindFocusAndReset(scope);
    return createTableFindResult(scope, controls, handleShortcut);
  };

export default useTableFind;
