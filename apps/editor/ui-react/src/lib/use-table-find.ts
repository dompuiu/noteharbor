import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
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

// Find is a cursor over the painted view, not a filter: it owns an open flag,
// A deferred query, the matching notes and the current match. Both the Table
// Screen and the All notes screen use this one implementation; only the rows
// It walks and the wider scope for "Search all" differ.
const { resolveCurrentIndex, resolveCurrentMatchId, useFindMatches } =
    tableFindMatchesModule,
  { useFindShortcutImpl } = tableFindShortcutsModule,
  {
    useFindInputFocus,
    useFindResetOnKeyChange,
    useFindRevealMatch,
    useReconcileFindCurrentId,
  } = tableFindEffectsModule,
  useTableFind = function useTableFind({
    allRows,
    hasActiveFilters = false,
    onCloseFocus,
    onRevealMatch,
    onSearchAll,
    resetKey,
    rows,
    searchColumns,
  }: UseTableFindOptions): {
    barProps: {
      canSearchAll: boolean;
      currentIndex: number;
      filtersActive: boolean;
      inputRef: RefObject<HTMLInputElement | null>;
      matchCount: number;
      onClose: () => void;
      onQueryChange: Dispatch<SetStateAction<string>>;
      onSearchAll: () => void;
      onStep: (direction: number) => void;
      pending: boolean;
      query: string;
    };
    canSearchAll: boolean;
    close: () => void;
    currentIndex: number;
    currentMatchId: number | undefined;
    handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
    inputRef: RefObject<HTMLInputElement | null>;
    isOpen: boolean;
    marksByNoteId: Map<number, Record<string, readonly string[]>>;
    matches: readonly DomainTypes.Note[];
    open: () => void;
    pending: boolean;
    query: string;
    queryActive: boolean;
    searchAll: () => void;
    setQuery: Dispatch<SetStateAction<string>>;
    status: string;
    step: (direction: number) => void;
  } {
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
