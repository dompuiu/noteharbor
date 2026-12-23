import { useEffect, useEffectEvent, useRef } from "react";
import type DomainTypes from "../types/domain";
import type { ScrollToOptions } from "@tanstack/react-virtual";

// The rows' focus registry: one DOM element per mounted note row, the row
// Pending mount, and the active note id shared with the keyboard handler.
const useShowcasePickerRowFocus = function useShowcasePickerRowFocus({
  activeNoteIdRef,
  addedIds,
  listRef,
  resetKey,
  rowVirtualizer,
  visible,
}: {
  readonly activeNoteIdRef: { readonly current: number | undefined };
  readonly addedIds: Readonly<Set<number>>;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly resetKey: string;
  readonly rowVirtualizer: {
    readonly scrollToIndex: (
      index: number,
      options?: Readonly<ScrollToOptions>,
    ) => void;
    readonly scrollToOffset: (
      toOffset: number,
      options?: Readonly<ScrollToOptions>,
    ) => void;
  };
  readonly visible: readonly DomainTypes.Note[];
}): {
  focusFirstRow: () => void;
  focusRow: (noteId: number) => void;
  registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  setActiveRow: (noteId: number | undefined) => void;
} {
  const rowElementsReference = useRef<Map<number, LockedHTMLDivElement>>(
      new Map(),
    ),
    pendingFocusReference = useRef<number | undefined>(undefined),
    setActiveRow = function setActiveRow(noteId: number | undefined): void {
      Reflect.set(activeNoteIdRef, "current", noteId);
    };

  {
    // A new filter or sort is a new list: jump back to the top so the window
    // Never opens mid-list on stale scroll, and drop the old row cursor.
    const resetPickerScroll = useEffectEvent(() => {
        rowVirtualizer.scrollToOffset(0);
        pendingFocusReference.current = undefined;
        Reflect.set(activeNoteIdRef, "current", undefined);
      }),
      ensureRowVisible = function ensureRowVisible(
        element: LockedHTMLElement,
      ): void {
        const shell = listRef.current;

        if (!shell) {
          return;
        }

        {
          const shellBounds = shell.getBoundingClientRect(),
            rowBounds = element.getBoundingClientRect();

          if (rowBounds.top < shellBounds.top) {
            Reflect.set(
              shell,
              "scrollTop",
              shell.scrollTop - (shellBounds.top - rowBounds.top),
            );
          } else if (rowBounds.bottom > shellBounds.bottom) {
            Reflect.set(
              shell,
              "scrollTop",
              shell.scrollTop + (rowBounds.bottom - shellBounds.bottom),
            );
          }
        }
      },
      doesActivateRow = function doesActivateRow(
        noteId: number,
        element: LockedHTMLDivElement,
      ): boolean {
        const checkbox = element.querySelector<HTMLInputElement>(
          'input[type="checkbox"]:not(:disabled)',
        );

        if (!checkbox) {
          return false;
        }

        checkbox.focus({ preventScroll: true });
        setActiveRow(noteId);
        ensureRowVisible(element);
        return true;
      },
      markPendingRow = function markPendingRow(
        noteId: number,
        index: number,
      ): void {
        pendingFocusReference.current = noteId;
        setActiveRow(noteId);
        rowVirtualizer.scrollToIndex(index, { align: "auto" });
      },
      // The focused row is the cursor. Moving it scrolls the row into the list
      // Viewport; a row that the virtualizer has not mounted yet is remembered and
      // Focused by its ref callback once it mounts.
      focusRow = function focusRow(noteId: number): void {
        const index = visible.findIndex((note) => note.id === noteId);

        if (index === -1) {
          return;
        }

        {
          const element = rowElementsReference.current.get(noteId);

          if (!element) {
            markPendingRow(noteId, index);
            return;
          }

          doesActivateRow(noteId, element);
        }
      },
      registerRowElement = function registerRowElement(
        noteId: number,
        element?: LockedHTMLDivElement | null,
      ): void {
        if (!element) {
          rowElementsReference.current.delete(noteId);
          return;
        }

        rowElementsReference.current.set(noteId, element);

        if (pendingFocusReference.current !== noteId) {
          return;
        }

        pendingFocusReference.current = undefined;
        doesActivateRow(noteId, element);
      },
      firstSelectableNote = function firstSelectableNote():
        | DomainTypes.Note
        | undefined {
        return visible.find((note) => !addedIds.has(note.id));
      },
      // Hand the filter bar's Down/Escape off to the first row, matching the Table.
      focusFirstRow = function focusFirstRow(): void {
        const first = firstSelectableNote();

        if (first) {
          focusRow(first.id);
        }
      };

    useEffect(() => {
      resetPickerScroll();
    }, [resetKey]);

    return { focusFirstRow, focusRow, registerRowElement, setActiveRow };
  }
};

export default useShowcasePickerRowFocus;
