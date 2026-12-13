import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { Note } from "../types/domain";

const ROW_ESTIMATE = 64;

interface ThumbPreview {
  noteId: number;
  offsetY: number;
}

interface UseShowcasePickerListOptions {
  visible: Note[];
  addedIds: Set<number>;
  filterBarRef: RefObject<{ focus: () => void } | null>;
  listRef: RefObject<HTMLDivElement | null>;
  resetKey: string;
}

// The picker's listbox: virtualization, the row cursor, the keyboard map and
// the thumbnail preview bubble. The shell owns filtering and selection; this
// hook owns what the list paints and where focus lands.
export function useShowcasePickerList({
  visible,
  addedIds,
  filterBarRef,
  listRef,
  resetKey,
}: UseShowcasePickerListOptions) {
  const [thumbPreview, setThumbPreview] = useState<ThumbPreview | null>(null);
  const [scrollbarWidth, setScrollbarWidth] = useState(0);
  const rowElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const thumbElementsRef = useRef<Map<number, HTMLElement>>(new Map());
  const pendingFocusRef = useRef<number | null>(null);
  const activeNoteIdRef = useRef<number | null>(null);

  const rowVirtualizer = useVirtualizer({
    count: visible.length,
    estimateSize: () => ROW_ESTIMATE,
    getScrollElement: () => listRef.current,
    overscan: 10,
  });
  const virtualRows = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();

  // The header sits outside the scrolling list, so it has to reserve the same
  // scrollbar gutter the rows lose. Measuring it keeps every column on the
  // row's own x position whether or not the list overflows.
  useEffect(() => {
    function measure() {
      const list = listRef.current;

      if (!list) {
        return;
      }

      const width = Math.max(0, list.offsetWidth - list.clientWidth);
      setScrollbarWidth((current) => (current === width ? current : width));
    }

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [listRef, visible.length]);

  // A new filter or sort is a new list: jump back to the top so the window
  // never opens mid-list on stale scroll, and drop the old row cursor.
  useEffect(() => {
    rowVirtualizer.scrollToOffset(0);
    pendingFocusRef.current = null;
    activeNoteIdRef.current = null;
  }, [resetKey, rowVirtualizer]);

  function showThumbPreview(noteId: number): void {
    setThumbPreview({ noteId, offsetY: 0 });
  }

  function hideThumbPreview(noteId: number): void {
    setThumbPreview((current) =>
      current?.noteId === noteId ? null : current,
    );
  }

  // Keep the preview bubble inside the scrolling list: measure the hovered
  // thumbnail against the list viewport and shift the bubble so it never
  // bleeds past the top or bottom edge. Re-clamps on scroll and resize, and
  // drops the preview when its row scrolls out of the virtual window.
  useEffect(() => {
    if (!thumbPreview) {
      return undefined;
    }

    const preview = thumbPreview;
    const shell = listRef.current;

    function updatePreviewPosition() {
      const shellElement = listRef.current;
      const thumbElement = thumbElementsRef.current.get(preview.noteId);

      if (!shellElement || !thumbElement) {
        setThumbPreview(null);
        return;
      }

      const shellBounds = shellElement.getBoundingClientRect();
      const thumbBounds = thumbElement.getBoundingClientRect();
      const previewHeight = 186;
      const desiredTop =
        thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2;
      const minTop = shellBounds.top + 8;
      const maxTop = shellBounds.bottom - previewHeight - 8;
      const clampedTop = Math.min(Math.max(desiredTop, minTop), maxTop);
      const offsetY = Math.round(clampedTop - desiredTop);

      setThumbPreview((current) =>
        current && current.noteId === preview.noteId
          ? current.offsetY === offsetY
            ? current
            : { ...current, offsetY }
          : current,
      );
    }

    updatePreviewPosition();
    shell?.addEventListener("scroll", updatePreviewPosition, { passive: true });
    window.addEventListener("resize", updatePreviewPosition);

    return () => {
      shell?.removeEventListener("scroll", updatePreviewPosition);
      window.removeEventListener("resize", updatePreviewPosition);
    };
  }, [listRef, thumbPreview]);

  function setActiveRow(noteId: number | null): void {
    activeNoteIdRef.current = noteId;
  }

  // The focused row is the cursor. Moving it scrolls the row into the list
  // viewport; a row that the virtualizer has not mounted yet is remembered and
  // focused by its ref callback once it mounts.
  function ensureRowVisible(element: HTMLElement): void {
    const shell = listRef.current;

    if (!shell) {
      return;
    }

    const shellBounds = shell.getBoundingClientRect();
    const rowBounds = element.getBoundingClientRect();

    if (rowBounds.top < shellBounds.top) {
      shell.scrollTop -= shellBounds.top - rowBounds.top;
    } else if (rowBounds.bottom > shellBounds.bottom) {
      shell.scrollTop += rowBounds.bottom - shellBounds.bottom;
    }
  }

  function focusRow(noteId: number): void {
    const index = visible.findIndex((note) => note.id === noteId);

    if (index < 0) {
      return;
    }

    const element = rowElementsRef.current.get(noteId);

    if (!element) {
      pendingFocusRef.current = noteId;
      setActiveRow(noteId);
      rowVirtualizer.scrollToIndex(index, { align: "auto" });
      return;
    }

    const checkbox = element.querySelector<HTMLInputElement>(
      'input[type="checkbox"]:not(:disabled)',
    );

    if (!checkbox) {
      return;
    }

    checkbox.focus({ preventScroll: true });
    setActiveRow(noteId);
    ensureRowVisible(element);
  }

  function registerRowElement(
    noteId: number,
    element: HTMLDivElement | null,
  ): void {
    if (!element) {
      rowElementsRef.current.delete(noteId);
      return;
    }

    rowElementsRef.current.set(noteId, element);

    if (pendingFocusRef.current !== noteId) {
      return;
    }

    pendingFocusRef.current = null;
    const checkbox = element.querySelector<HTMLInputElement>(
      'input[type="checkbox"]:not(:disabled)',
    );

    if (checkbox) {
      checkbox.focus({ preventScroll: true });
      setActiveRow(noteId);
      ensureRowVisible(element);
    }
  }

  function registerThumbElement(
    noteId: number,
    element: HTMLElement | null,
  ): void {
    if (!element) {
      thumbElementsRef.current.delete(noteId);
      return;
    }

    thumbElementsRef.current.set(noteId, element);
  }

  function firstSelectableNote() {
    return visible.find((note) => !addedIds.has(note.id));
  }

  // Hand the filter bar's Down/Escape off to the first row, matching the Table.
  function focusFirstRow() {
    const first = firstSelectableNote();

    if (first) {
      focusRow(first.id);
    }
  }

  // Notes already on the entry are disabled, so walking the list steps over
  // them instead of parking the cursor on a row that cannot be picked.
  function selectableIndex(from: number, direction: number): number {
    let index = from;

    while (index >= 0 && index < visible.length) {
      if (!addedIds.has(visible[index].id)) {
        return index;
      }

      index += direction;
    }

    return -1;
  }

  function moveRowFocus(offset: number): void {
    if (!visible.length) {
      return;
    }

    const currentIndex = visible.findIndex(
      (note) => note.id === activeNoteIdRef.current,
    );

    // Up from the first row hands focus back to the filter, like the Table.
    if (offset < 0 && currentIndex === 0) {
      setActiveRow(null);
      filterBarRef.current?.focus();
      return;
    }

    const baseIndex = currentIndex >= 0 ? currentIndex : offset > 0 ? -1 : 0;
    const nextIndex = selectableIndex(baseIndex + offset, offset > 0 ? 1 : -1);

    if (nextIndex >= 0) {
      focusRow(visible[nextIndex].id);
    }
  }

  function pageRows(direction: number): void {
    if (!visible.length) {
      return;
    }

    const shell = listRef.current;
    const pageSize = Math.max(
      1,
      Math.floor((shell?.clientHeight || ROW_ESTIMATE * 5) / ROW_ESTIMATE),
    );
    const currentIndex = visible.findIndex(
      (note) => note.id === activeNoteIdRef.current,
    );
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    const nextIndex = selectableIndex(
      Math.min(
        Math.max(baseIndex + direction * pageSize, 0),
        visible.length - 1,
      ),
      direction > 0 ? 1 : -1,
    );

    if (nextIndex >= 0) {
      focusRow(visible[nextIndex].id);
    }
  }

  function focusEdgeRow(last: boolean): void {
    const selectable = visible.filter((note) => !addedIds.has(note.id));

    if (!selectable.length) {
      return;
    }

    focusRow(selectable[last ? selectable.length - 1 : 0].id);
  }

  // One key handler for the whole list: rows hold the checkbox, so every
  // navigation key arrives here by bubbling.
  function handleListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }

    const target = event.target;

    if (
      !(target instanceof HTMLInputElement) ||
      target.type !== "checkbox" ||
      !target.closest(".showcase-note-row")
    ) {
      return;
    }

    switch (event.key) {
      case "ArrowDown":
      case "j":
        event.preventDefault();
        moveRowFocus(1);
        return;
      case "ArrowUp":
      case "k":
        event.preventDefault();
        moveRowFocus(-1);
        return;
      case "Home":
        event.preventDefault();
        focusEdgeRow(false);
        return;
      case "End":
        event.preventDefault();
        focusEdgeRow(true);
        return;
      case "PageDown":
        event.preventDefault();
        pageRows(1);
        return;
      case "PageUp":
        event.preventDefault();
        pageRows(-1);
        return;
      case "Enter":
        // Space is the native checkbox toggle; Enter is offered as the same
        // action so the list needs no modifier to pick a note.
        event.preventDefault();

        if (!target.disabled) {
          target.click();
        }
        return;
      default:
    }
  }

  // jsdom (and the first paint before the scroll element is measured) yields
  // no virtual rows; fall back to the plain list so the notes are still
  // visible and selectable. A measured browser always takes the virtual path.
  const useVirtualList = virtualRows.length > 0;

  return {
    rowVirtualizer,
    virtualRows,
    totalSize,
    useVirtualList,
    scrollbarWidth,
    thumbPreview,
    setActiveRow,
    showThumbPreview,
    hideThumbPreview,
    registerRowElement,
    registerThumbElement,
    focusFirstRow,
    handleListKeyDown,
  };
}

export type ShowcasePickerList = ReturnType<typeof useShowcasePickerList>;
