import { useMemo, useRef, useState } from "react";
import type TableFindTypes from "./use-table-find-types";
import findHelpersModule from "./use-table-find-helpers";
import tableFindEffectsModule from "./table-find-effects";
import tableFindMatchesModule from "./table-find-matches";
import tableFindShortcutsModule from "./table-find-shortcuts";

type UseTableFindOptions = TableFindTypes["UseTableFindOptions"];
type FindBaseState = TableFindTypes["FindBaseState"];
type FindMatchesState = TableFindTypes["FindMatchesState"];
type FindControlsScope =
  TableFindTypes<UseTableFindOptions>["FindControlsScope"];
type UseTableFindResult = TableFindTypes["FindResult"];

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
