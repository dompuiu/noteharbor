import {
  type RefObject,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

interface UseTableFindOptions {
  allRows: readonly DomainTypes.Note[];
  hasActiveFilters?: boolean;
  onCloseFocus?: (noteId: number | undefined) => void;
  onRevealMatch?: (noteId: number) => void;
  onSearchAll?: () => void;
  resetKey?: unknown;
  rows: readonly DomainTypes.Note[];
  searchColumns: readonly DomainTypes.TableColumn[];
}

interface FindCondition {
  field: "all";
  id: string;
  negated: boolean;
  value: string;
}

interface FilterMatchesOptions {
  query: string;
  queryActive: boolean;
  rows: readonly DomainTypes.Note[];
  searchColumns: readonly DomainTypes.TableColumn[];
}

interface ResolveCanSearchAllOptions {
  allRows: readonly DomainTypes.Note[];
  condition: FindCondition;
  hasActiveFilters: boolean;
  matches: readonly DomainTypes.Note[];
  queryActive: boolean;
  searchColumns: readonly DomainTypes.TableColumn[];
}

interface UseFindMatchesOptions {
  allRows: readonly DomainTypes.Note[];
  hasActiveFilters: boolean;
  isOpen: boolean;
  query: string;
  rows: readonly DomainTypes.Note[];
  searchColumns: readonly DomainTypes.TableColumn[];
}

interface ShortcutImpl {
  close: () => void;
  isOpen: boolean;
  open: () => void;
  step: (direction: number) => void;
}

interface UseFindResetOptions {
  resetKey: unknown;
  setCurrentId: (id: number | undefined) => void;
  setIsOpen: (isOpen: boolean) => void;
  setQuery: (query: string) => void;
}

interface UseFindRevealOptions {
  currentIndex: number;
  currentMatchId: number | undefined;
  isOpen: boolean;
  onRevealMatch?: (noteId: number) => void;
}

interface UseReconcileFindOptions {
  currentId: number | undefined;
  isOpen: boolean;
  matches: readonly DomainTypes.Note[];
  setCurrentId: (id: number | undefined) => void;
}

// Find is a cursor over the painted view, not a filter: it owns an open flag,
// A deferred query, the matching notes and the current match. Both the Table
// Screen and the All notes screen use this one implementation; only the rows
// It walks and the wider scope for "Search all" differ.
const { marksForNote } = noteViewModule,
  { matchesSearchQuery } = tableColumnsModule,
  resolveCurrentIndex = function resolveCurrentIndex(
    matches: readonly DomainTypes.Note[],
    currentPosition: number,
  ): number {
    if (matches.length > 0) {
      return Math.max(currentPosition, 0);
    }
    return -1;
  },
  resolveCurrentMatchId = function resolveCurrentMatchId(
    matches: readonly DomainTypes.Note[],
    currentIndex: number,
  ): number | undefined {
    if (currentIndex >= 0) {
      return matches[currentIndex].id;
    }
    return;
  },
  isFindOpenShortcut = function isFindOpenShortcut(event: KeyboardEvent) {
    return (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "f"
    );
  },
  resolveF3Direction = function resolveF3Direction(
    isShiftKey: boolean,
  ): number {
    if (isShiftKey) {
      return -1;
    }
    return 1;
  },
  doesHandleFindOpenShortcut = function doesHandleFindOpenShortcut(
    event: KeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (!isFindOpenShortcut(event)) {
      return false;
    }

    event.preventDefault();
    impl.open();
    return true;
  },
  doesHandleFindStepShortcut = function doesHandleFindStepShortcut(
    event: KeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (event.key !== "F3" || !impl.isOpen) {
      return false;
    }

    event.preventDefault();
    impl.step(resolveF3Direction(event.shiftKey));
    return true;
  },
  doesHandleFindEscapeShortcut = function doesHandleFindEscapeShortcut(
    event: KeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (event.key !== "Escape" || !impl.isOpen) {
      return false;
    }

    event.preventDefault();
    impl.close();
    return true;
  },
  collectFindMarks = function collectFindMarks(
    matches: readonly DomainTypes.Note[],
    condition: FindCondition,
    searchColumns: readonly DomainTypes.TableColumn[],
  ) {
    return new Map(
      matches.map((note): [number, ReturnType<typeof marksForNote>] => {
        const returnValue: [number, ReturnType<typeof marksForNote>] = [
          note.id,
          marksForNote(note, [condition], { normalized: true, searchColumns }),
        ];
        return returnValue;
      }),
    );
  },
  filterMatches = function filterMatches({
    query,
    queryActive,
    rows,
    searchColumns,
  }: FilterMatchesOptions): DomainTypes.Note[] {
    if (!queryActive) {
      return [];
    }
    return rows.filter((note) =>
      matchesSearchQuery(note, query, searchColumns),
    );
  },
  canSearchAllNotes = function canSearchAllNotes({
    allRows,
    condition,
    hasActiveFilters,
    matches,
    queryActive,
    searchColumns,
  }: ResolveCanSearchAllOptions): boolean {
    if (!hasActiveFilters || !queryActive || matches.length > 0) {
      return false;
    }
    return allRows.some((note) =>
      matchesSearchQuery(note, condition.value, searchColumns),
    );
  },
  doesHandleFindShortcutKey = function doesHandleFindShortcutKey(
    event: KeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (
      doesHandleFindOpenShortcut(event, impl) ||
      doesHandleFindStepShortcut(event, impl)
    ) {
      return true;
    }

    return doesHandleFindEscapeShortcut(event, impl);
  },
  useFindMatches = function useFindMatches({
    allRows,
    hasActiveFilters,
    isOpen,
    query,
    rows,
    searchColumns,
  }: UseFindMatchesOptions) {
    const deferredQuery = useDeferredValue(query),
      queryActive = isOpen && deferredQuery.trim().length > 0,
      pending = isOpen && query.trim() !== deferredQuery.trim(),
      condition: FindCondition = {
        field: "all" as const,
        id: "find",
        negated: false,
        value: deferredQuery,
      },
      matches = filterMatches({
        query: condition.value,
        queryActive,
        rows,
        searchColumns,
      }),
      marksByNoteId = collectFindMarks(matches, condition, searchColumns),
      canSearchAll = canSearchAllNotes({
        allRows,
        condition,
        hasActiveFilters,
        matches,
        queryActive,
        searchColumns,
      });

    return { canSearchAll, marksByNoteId, matches, pending, queryActive };
  },
  useFindShortcutImpl = function useFindShortcutImpl({
    close,
    isOpen,
    open,
    step,
  }: ShortcutImpl) {
    const shortcutImplReference = useRef<ShortcutImpl | undefined>(undefined);

    useEffect(() => {
      shortcutImplReference.current = { close, isOpen, open, step };
    });

    return function isHandleShortcut(event: KeyboardEvent): boolean {
      const impl = shortcutImplReference.current;

      if (!impl) {
        return false;
      }

      return doesHandleFindShortcutKey(event, impl);
    };
  },
  useFindRevealMatch = function useFindRevealMatch({
    currentIndex,
    currentMatchId,
    isOpen,
    onRevealMatch,
  }: UseFindRevealOptions) {
    const revealMatch = useEffectEvent((noteId: number) => {
      onRevealMatch?.(noteId);
    });

    useEffect(() => {
      // Reveal the current match after it lands. Focus stays in the input, so no
      // Row cursor is painted and typing is never interrupted.
      if (!isOpen || currentMatchId == undefined) {
        return;
      }

      revealMatch(currentMatchId);
      // The index is a dependency because a filter or sort change can re-order
      // The matches while the current note stays the same.
    }, [currentIndex, currentMatchId, isOpen]);
  },
  useFindInputFocus = function useFindInputFocus(
    isOpen: boolean,
    inputReference: RefObject<HTMLInputElement | null>,
  ) {
    useEffect(() => {
      if (!isOpen) {
        return;
      }

      const frameId = requestAnimationFrame(() => {
        inputReference.current?.focus();
        inputReference.current?.select();
      });

      return () => cancelAnimationFrame(frameId);
    }, [inputReference, isOpen]);
  },
  useFindResetOnKeyChange = function useFindResetOnKeyChange({
    resetKey,
    setCurrentId,
    setIsOpen,
    setQuery,
  }: UseFindResetOptions) {
    const [previousResetKey, setPreviousResetKey] = useState(resetKey);
    if (previousResetKey === resetKey) {
      return;
    }

    setPreviousResetKey(resetKey);
    if (resetKey === undefined) {
      return;
    }

    setIsOpen(false);
    setQuery("");
    setCurrentId(undefined);
  },
  useReconcileFindCurrentId = function useReconcileFindCurrentId({
    currentId,
    isOpen,
    matches,
    setCurrentId,
  }: UseReconcileFindOptions) {
    // Keep the stored current match honest: a filter, sort or column change
    // Can remove it, in which case find falls back to the first match.
    if (isOpen && matches.length === 0 && currentId != undefined) {
      setCurrentId(undefined);
    } else if (
      isOpen &&
      matches.length > 0 &&
      matches.every((note) => note.id !== currentId)
    ) {
      setCurrentId(matches[0].id);
    }
  },
  useTableFind = function useTableFind({
    allRows,
    hasActiveFilters = false,
    onCloseFocus,
    onRevealMatch,
    onSearchAll,
    resetKey,
    rows,
    searchColumns,
  }: UseTableFindOptions) {
    const inputReference = useRef<HTMLInputElement | null>(null),
      [isOpen, setIsOpen] = useState<boolean>(false),
      [query, setQuery] = useState<string>(""),
      [currentId, setCurrentId] = useState<number | undefined>();
    {
      // Defer the query like the painted view: typing must not rebuild every row
      // Model or the virtualizer in the urgent render.
      const { canSearchAll, marksByNoteId, matches, pending, queryActive } =
          useFindMatches({
            allRows,
            hasActiveFilters,
            isOpen,
            query,
            rows,
            searchColumns,
          }),
        currentPosition = matches.findIndex((note) => note.id === currentId),
        currentIndex = resolveCurrentIndex(matches, currentPosition),
        currentMatchId = resolveCurrentMatchId(matches, currentIndex),
        reset = function reset(): void {
          setQuery("");
          setCurrentId(undefined);
        },
        focusInput = function focusInput(): void {
          inputReference.current?.focus();
          inputReference.current?.select();
        },
        open = function open(): void {
          if (isOpen) {
            // A second Ctrl/Cmd+F is "find again": keep the query and let the
            // Collector replace or step it from the input.
            focusInput();
            return;
          }

          setIsOpen(true);
          reset();
        },
        close = function close(): void {
          const noteId = currentMatchId;

          setIsOpen(false);
          reset();

          // Hand focus to the row find was last on, or to the table anchor when
          // There is no row to land on. The screen owns that focus target because
          // It owns the table's anchor and cursor.
          onCloseFocus?.(noteId);
        },
        step = function step(direction: number): void {
          if (matches.length < 2) {
            return;
          }

          const from = Math.max(currentIndex, 0),
            next = (from + direction + matches.length) % matches.length;

          setCurrentId(matches[next].id);
        },
        searchAll = function searchAll(): void {
          // The fallback deliberately changes the view: the screen clears whatever
          // Hid the match, keeps the query, and lets the reconcile effect land on
          // The first match. Focus returns to the bar at once.
          onSearchAll?.();
          setCurrentId(undefined);
          focusInput();
        },
        // The window key handler re-subscribes on many unrelated state changes, so
        // Keep this stable and read the latest render through the ref.
        handleShortcut = useFindShortcutImpl({ close, isOpen, open, step });

      useReconcileFindCurrentId({ currentId, isOpen, matches, setCurrentId });
      useFindRevealMatch({
        currentIndex,
        currentMatchId,
        isOpen,
        onRevealMatch,
      });
      useFindInputFocus(isOpen, inputReference);
      // Find belongs to one view. The Table screen resets it on a collection
      // Switch; All notes passes no key and keeps it across scope changes.
      useFindResetOnKeyChange({ resetKey, setCurrentId, setIsOpen, setQuery });

      return {
        barProps: {
          canSearchAll,
          currentIndex,
          filtersActive: hasActiveFilters,
          inputRef: inputReference,
          matchCount: matches.length,
          onClose: close,
          onQueryChange: setQuery,
          onSearchAll: searchAll,
          onStep: step,
          pending,
          query,
        },
        canSearchAll,
        close,
        currentIndex,
        currentMatchId,
        handleShortcut,
        inputRef: inputReference,
        isOpen,
        marksByNoteId,
        matches,
        open,
        pending,
        query,
        queryActive,
        searchAll,
        setQuery,
        status: chooseLazy(
          !queryActive,
          () => "",
          () => {
            const returnValue = chooseLazy(
              matches.length > 0,
              () => ` · Find ${currentIndex + 1} of ${matches.length}`,
              () => " · Find no matches",
            );
            return returnValue;
          },
        ),
        step,
      };
    }
  };

export default useTableFind;
