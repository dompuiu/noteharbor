/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Find controller owns query, match cursor, focus and shortcut effects for one view. */
import {
  createDeferred,
  createEffect,
  createMemo,
  createSignal,
  untrack,
} from "solid-js";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import tableFindMatchesModule from "./table-find-matches";

type TableFindController = TableViewTypes.TableFindController;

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

interface MatchEffectState {
  readonly current: number | undefined;
  readonly matches: readonly DomainTypes.Note[];
}

interface RevealEffectState {
  readonly id: number | undefined;
  readonly index: number;
  readonly onRevealMatch: ((noteId: number) => void) | undefined;
}

const { resolveCurrentIndex, resolveCurrentMatchId, resolveFindMatches } =
    tableFindMatchesModule,
  INITIAL_RESET_KEY = Symbol("initial find reset key"),
  findInput = function findInput(
    inputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): void {
    inputReference.current?.focus();
    inputReference.current?.select();
  },
  nextMatchId = function nextMatchId(
    allMatches: readonly DomainTypes.Note[],
    currentIndex: number,
    direction: number,
  ): number {
    const from = Math.max(currentIndex, 0),
      next = (from + direction + allMatches.length) % allMatches.length;
    return allMatches[next].id;
  },
  stepDirection = function stepDirection(isBackward: boolean): number {
    if (isBackward) {
      return -1;
    }
    return 1;
  },
  isFindOpenShortcut = function isFindOpenShortcut(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "f"
    );
  },
  useTableFind = function useTableFind(
    options: () => UseTableFindOptions,
  ): TableFindController {
    const [isOpen, setIsOpen] = createSignal(false),
      [query, setQuerySignal] = createSignal(""),
      [currentId, setCurrentId] = createSignal<number | undefined>(),
      inputReference: LockedReferenceObject<LockedHTMLInputElement | null> = {
        // eslint-disable-next-line unicorn/no-null -- DOM reference uses null until the input mounts.
        current: null,
      },
      deferredQuery = createDeferred(() => query()),
      matchesState = createMemo(() => {
        const current = options();
        return resolveFindMatches(
          {
            allRows: current.allRows,
            hasActiveFilters: current.hasActiveFilters ?? false,
            rows: current.rows,
            searchColumns: current.searchColumns,
          },
          isOpen(),
          deferredQuery(),
        );
      }),
      matches = createMemo(() => matchesState().matches),
      currentIndex = createMemo(() => {
        const allMatches = matches(),
          position = allMatches.findIndex((note) => note.id === currentId()),
          index = resolveCurrentIndex(allMatches, position);
        return index;
      }),
      currentMatchId = createMemo(() =>
        resolveCurrentMatchId(matches(), currentIndex()),
      ),
      status = createMemo(() => {
        if (!matchesState().queryActive) {
          return "";
        }
        if (matches().length > 0) {
          return ` · Find ${currentIndex() + 1} of ${matches().length}`;
        }
        return " · Find no matches";
      }),
      pending = createMemo(
        () => isOpen() && query().trim() !== deferredQuery().trim(),
      ),
      resetFind = function resetFind(): void {
        setQuerySignal("");
        setCurrentId(undefined);
      },
      open = function open(): void {
        if (isOpen()) {
          findInput(inputReference);
          return;
        }
        setIsOpen(true);
        resetFind();
      },
      close = function close(): void {
        const noteId = currentMatchId();
        setIsOpen(false);
        resetFind();
        options().onCloseFocus?.(noteId);
      },
      step = function step(direction: number): void {
        const allMatches = matches();
        if (allMatches.length < 2) {
          return;
        }
        setCurrentId(nextMatchId(allMatches, currentIndex(), direction));
      },
      searchAll = function searchAll(): void {
        options().onSearchAll?.();
        setCurrentId(undefined);
        findInput(inputReference);
      },
      setQuery = function setQuery(nextQuery: string): void {
        setQuerySignal(nextQuery);
      },
      didHandleShortcutEscape = function didHandleShortcutEscape(
        event: LockedDOMKeyboardEvent,
      ): boolean {
        if (event.key !== "Escape" || !isOpen()) {
          return false;
        }
        event.preventDefault();
        close();
        return true;
      },
      canHandleShortcut = function canHandleShortcut(
        event: LockedDOMKeyboardEvent,
      ): boolean {
        if (isFindOpenShortcut(event)) {
          event.preventDefault();
          open();
          return true;
        }
        if (event.key === "F3" && isOpen()) {
          event.preventDefault();
          step(stepDirection(event.shiftKey));
          return true;
        }
        return didHandleShortcutEscape(event);
      },
      matchStateFor = function matchStateFor(): MatchEffectState {
        if (!isOpen()) {
          return { current: undefined, matches: [] };
        }
        return { current: currentId(), matches: matches() };
      },
      revealStateFor = function revealStateFor(): RevealEffectState {
        if (!isOpen()) {
          return { id: undefined, index: 0, onRevealMatch: undefined };
        }
        // Callbacks are stable; keep the reveal effect off row-data subscriptions.
        const current = untrack(options);
        return {
          id: currentMatchId(),
          index: currentIndex(),
          onRevealMatch: current.onRevealMatch,
        };
      },
      barPropertiesFor =
        function barPropertiesFor(): TableViewTypes.TableFindBarProperties {
          return {
            canSearchAll: matchesState().canSearchAll,
            currentIndex: currentIndex(),
            filtersActive: options().hasActiveFilters ?? false,
            inputRef: inputReference,
            matchCount: matches().length,
            onClose: close,
            onQueryChange: setQuery,
            onSearchAll: searchAll,
            onStep: step,
            pending: pending(),
            query: query(),
          };
        },
      barProperties = createMemo(barPropertiesFor);

    let previousResetKey: unknown = INITIAL_RESET_KEY;
    createEffect(
      () => options().resetKey,
      (nextKey) => {
        if (nextKey === previousResetKey) {
          return;
        }
        previousResetKey = nextKey;
        if (nextKey === undefined) {
          return;
        }
        setIsOpen(false);
        resetFind();
      },
    );

    createEffect(matchStateFor, (state) => {
      const { current, matches: allMatches } = state;
      if (allMatches.length === 0 && current !== undefined) {
        setCurrentId(undefined);
      } else if (
        allMatches.length > 0 &&
        allMatches.every((note) => note.id !== current)
      ) {
        setCurrentId(allMatches[0].id);
      }
    });

    createEffect(revealStateFor, (state) => {
      if (state.id !== undefined) {
        state.onRevealMatch?.(state.id);
      }
    });

    createEffect(
      () => isOpen(),
      (isOpenValue) => {
        if (!isOpenValue) {
          return (): void => undefined;
        }
        const frameId = requestAnimationFrame(() => {
          findInput(inputReference);
        });
        return (): void => {
          cancelAnimationFrame(frameId);
        };
      },
    );

    return {
      barProps: barProperties,
      canSearchAll: () => matchesState().canSearchAll,
      close,
      currentIndex,
      currentMatchId,
      handleShortcut: canHandleShortcut,
      inputRef: inputReference,
      isOpen,
      marksByNoteId: () => matchesState().marksByNoteId,
      matches,
      open,
      pending,
      query,
      queryActive: () => matchesState().queryActive,
      searchAll,
      setQuery,
      status,
      step,
    };
  };

export default useTableFind;
