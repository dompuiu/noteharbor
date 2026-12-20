import {
  useCallback,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Note, TableColumn } from "../types/domain";
import { marksForNote } from "./noteView";
import { matchesSearchQuery } from "./tableColumns";

interface UseTableFindOptions {
  allRows: readonly Note[];
  hasActiveFilters?: boolean;
  onCloseFocus?: (noteId: number | undefined) => void;
  onRevealMatch?: (noteId: number) => void;
  onSearchAll?: () => void;
  resetKey?: unknown;
  rows: readonly Note[];
  searchColumns: readonly TableColumn[];
}

interface ShortcutImpl {
  close: () => void;
  isOpen: boolean;
  open: () => void;
  step: (direction: number) => void;
}

// Find is a cursor over the painted view, not a filter: it owns an open flag,
// A deferred query, the matching notes and the current match. Both the Table
// Screen and the All notes screen use this one implementation; only the rows
// It walks and the wider scope for "Search all" differ.
export const useTableFind = function useTableFind({
  allRows,
  hasActiveFilters = false,
  onCloseFocus,
  onRevealMatch,
  onSearchAll,
  resetKey,
  rows,
  searchColumns,
}: UseTableFindOptions) {
  const inputRef = useRef<HTMLInputElement | null>(null),
    [isOpen, setIsOpen] = useState<boolean>(false),
    [query, setQuery] = useState<string>(""),
    [currentId, setCurrentId] = useState<number | undefined>(undefined),
    // Defer the query like the painted view: typing must not rebuild every row
    // Model or the virtualizer in the urgent render.
    deferredQuery = useDeferredValue(query),
    queryActive = isOpen && deferredQuery.trim().length > 0,
    pending = isOpen && query.trim() !== deferredQuery.trim(),
    condition = useMemo(
      () => ({
        field: "all" as const,
        id: "find",
        negated: false,
        value: deferredQuery,
      }),
      [deferredQuery],
    );
  {
    const matches = useMemo((): Note[] => {
        if (!queryActive) {
          return [];
        }

        return rows.filter((note) =>
          matchesSearchQuery(note, condition.value, searchColumns),
        );
      }, [condition, queryActive, rows, searchColumns]),
      currentPosition = matches.findIndex((note) => note.id === currentId);
    let currentIndex, currentMatchId;
    if (matches.length > 0) {
      currentIndex = Math.max(currentPosition, 0);
    } else {
      currentIndex = -1;
    }

    if (currentIndex >= 0) {
      currentMatchId = matches[currentIndex].id;
    } else {
      currentMatchId = undefined;
    }

    // Keep the marks apart from the row models: an unmatchable row keeps its
    // Model and identity, so typing in find only repaints the marks that changed.
    {
      const marksByNoteId = useMemo(() => {
          const map = new Map<number, ReturnType<typeof marksForNote>>();

          for (const note of matches) {
            map.set(
              note.id,
              marksForNote(note, [condition], searchColumns, {
                normalized: true,
              }),
            );
          }

          return map;
        }, [condition, matches, searchColumns]),
        // The fallback only makes sense when clearing the filters would reveal a
        // Match. The wider scope is a parameter because the two screens clear to
        // Different lists.
        canSearchAll = useMemo(() => {
          if (!hasActiveFilters || !queryActive || matches.length > 0) {
            return false;
          }

          return allRows.some((note) =>
            matchesSearchQuery(note, condition.value, searchColumns),
          );
        }, [
          allRows,
          condition,
          hasActiveFilters,
          matches.length,
          queryActive,
          searchColumns,
        ]);

      let reset = function reset(): void {
          setQuery("");
          setCurrentId(undefined);
        },
        focusInput = function focusInput(): void {
          inputRef.current?.focus();
          inputRef.current?.select();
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
        };

      // The window key handler re-subscribes on many unrelated state changes, so
      // Keep this stable and read the latest render through the ref.
      {
        const shortcutImplRef = useRef<ShortcutImpl | undefined>(undefined);
        useEffect(() => {
          shortcutImplRef.current = { close, isOpen, open, step };
        });

        {
          const handleShortcut = useCallback(
            (event: KeyboardEvent): boolean => {
              const impl = shortcutImplRef.current;

              if (!impl) {
                return false;
              }

              if (
                (event.metaKey || event.ctrlKey) &&
                !event.altKey &&
                !event.shiftKey &&
                event.key.toLowerCase() === "f"
              ) {
                event.preventDefault();
                impl.open();
                return true;
              }

              // F3 / Shift+F3 walk the matches without moving focus out of the input.
              if (event.key === "F3" && impl.isOpen) {
                event.preventDefault();
                let value;
                if (event.shiftKey) {
                  value = -1;
                } else {
                  value = 1;
                }
                impl.step(value);
                return true;
              }

              // Find closes before any other Escape level.
              if (event.key === "Escape" && impl.isOpen) {
                event.preventDefault();
                impl.close();
                return true;
              }

              return false;
            },
            [],
          );

          // Keep the stored current match honest: a filter, sort or column change
          // Can remove it, in which case find falls back to the first match.
          if (isOpen && matches.length === 0 && currentId != undefined) {
            setCurrentId(undefined);
          } else if (
            isOpen &&
            matches.length > 0 &&
            !matches.some((note) => note.id === currentId)
          ) {
            setCurrentId(matches[0].id);
          }

          {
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
          }

          useEffect(() => {
            if (!isOpen) {
              return;
            }

            const frameId = window.requestAnimationFrame(() => {
              inputRef.current?.focus();
              inputRef.current?.select();
            });

            return () => window.cancelAnimationFrame(frameId);
          }, [isOpen]);

          // Find belongs to one view. The Table screen resets it on a collection
          // Switch; All notes passes no key and keeps it across scope changes.
          {
            const [previousResetKey, setPreviousResetKey] = useState(resetKey);
            if (previousResetKey !== resetKey) {
              setPreviousResetKey(resetKey);
              if (resetKey !== undefined) {
                setIsOpen(false);
                setQuery("");
                setCurrentId(undefined);
              }
            }
          }

          {
            let status;
            if (queryActive) {
              let text;
              if (matches.length > 0) {
                text = `${currentIndex + 1} of ${matches.length}`;
              } else {
                text = "no matches";
              }
              status = ` · Find ${text}`;
            } else {
              status = "";
            }

            return {
              barProps: {
                canSearchAll,
                currentIndex,
                filtersActive: hasActiveFilters,
                inputRef,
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
              inputRef,
              isOpen,
              marksByNoteId,
              matches,
              open,
              pending,
              query,
              queryActive,
              searchAll,
              setQuery,
              status,
              step,
            };
          }
        }
      }
    }
  }
};
