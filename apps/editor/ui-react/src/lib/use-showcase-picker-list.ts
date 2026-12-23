import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import resolveListboxMove, { type ListboxMove } from "./listbox-move";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import useVirtualizer from "./use-virtualizer";

type VirtualizerMeasureElement<Item extends Element = Element> = (
  node: Item | null,
) => void;

// The picker's listbox: virtualization, the row cursor, the keyboard map and
// The thumbnail preview bubble. The shell owns filtering and selection; this
// Hook owns what the list paints and where focus lands.
const ROW_ESTIMATE = 64,
  PREVIEW_MARGIN = 8,
  DEFAULT_VISIBLE_ROWS = 5,
  pageHeightFor = function pageHeightFor(
    shell: LockedHTMLDivElement | null | undefined,
  ): number {
    const height = shell?.clientHeight;
    if (height !== undefined && height > 0) {
      return height;
    }
    return ROW_ESTIMATE * DEFAULT_VISIBLE_ROWS;
  },
  observePreviewResize = function observePreviewResize(
    shell: LockedHTMLDivElement | null,
    callback: () => void,
  ): ResizeObserver | undefined {
    if (!shell || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(callback);
    observer.observe(domTypeGuards.requireElement(shell));
    return observer;
  },
  stepDirection = function stepDirection(offset: number): 1 | -1 {
    if (offset > 0) {
      return 1;
    }
    return -1;
  },
  moveBaseIndex = function moveBaseIndex(
    currentIndex: number,
    offset: number,
  ): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }

    if (offset > 0) {
      return -1;
    }
    return 0;
  },
  pageBaseIndex = function pageBaseIndex(currentIndex: number): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }
    return 0;
  },
  isRowCheckboxTarget = function isRowCheckboxTarget(
    target: LockedEventTarget | null,
  ): target is HTMLInputElement {
    if (!(target instanceof HTMLInputElement)) {
      return false;
    }

    return (
      target.type === "checkbox" &&
      target.closest(".showcase-note-row") !== null
    );
  },
  handleRowEnter = function handleRowEnter(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    target: LockedHTMLInputElement,
  ): void {
    if (event.key !== "Enter") {
      return;
    }

    // Space is the native checkbox toggle; Enter is offered as the same
    // Action so the list needs no modifier to pick a note.
    event.preventDefault();

    if (!target.disabled) {
      target.click();
    }
  },
  useShowcasePickerList = function useShowcasePickerList({
    visible,
    addedIds,
    filterBarRef,
    listRef,
    resetKey,
  }: UseShowcasePickerListOptions): {
    focusFirstRow: () => void;
    handleListKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    ) => void;
    hideThumbPreview: (noteId: number) => void;
    registerRowElement: (
      noteId: number,
      element?: LockedHTMLDivElement | null,
    ) => void;
    registerThumbElement: (
      noteId: number,
      element?: LockedHTMLElement | null,
    ) => void;
    rowVirtualizer: {
      getTotalSize: () => number;
      getVirtualItems: () => VirtualItem[];
      measureElement: VirtualizerMeasureElement;
      options: Readonly<
        Omit<
          ReactVirtualizerOptions<Element, Element>,
          "observeElementRect" | "observeElementOffset" | "scrollToFn"
        >
      >;
      renderVersion: number;
      scrollToIndex: (
        index: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
      scrollToOffset: (
        toOffset: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
    };
    scrollbarWidth: number;
    setActiveRow: (noteId: number | undefined) => void;
    showThumbPreview: (noteId: number) => void;
    thumbPreview: ThumbPreview | undefined;
    totalSize: number;
    useVirtualList: boolean;
    virtualRows: VirtualItem[];
  } {
    const [thumbPreview, setThumbPreview] = useState<
        ThumbPreview | undefined
      >(),
      [scrollbarWidth, setScrollbarWidth] = useState(0),
      rowElementsReference = useRef<Map<number, LockedHTMLDivElement>>(
        new Map(),
      ),
      thumbElementsReference = useRef<Map<number, LockedHTMLElement>>(
        new Map(),
      ),
      pendingFocusReference = useRef<number | undefined>(undefined),
      activeNoteIdReference = useRef<number | undefined>(undefined),
      rowVirtualizer = useVirtualizer({
        count: visible.length,
        estimateSize: () => ROW_ESTIMATE,
        getScrollElement: function getScrollElement(): Element | null {
          const element = listRef.current;
          if (!element) {
            return document.documentElement.parentElement;
          }
          return domTypeGuards.requireElement(element);
        },
        overscan: 10,
      }),
      virtualRows = rowVirtualizer.getVirtualItems(),
      totalSize = rowVirtualizer.getTotalSize();

    // The header sits outside the scrolling list, so it has to reserve the same
    // Scrollbar gutter the rows lose. Measuring it keeps every column on the
    // Row's own x position whether or not the list overflows.
    useEffect((): undefined | (() => void) => {
      const measure = function measure(): void {
          const list = listRef.current;

          if (!list) {
            return;
          }

          {
            const width = Math.max(0, list.offsetWidth - list.clientWidth);

            setScrollbarWidth((current) => {
              if (current === width) {
                return current;
              }
              return width;
            });
          }
        },
        list = listRef.current;

      measure();

      if (!list || typeof ResizeObserver === "undefined") {
        return undefined;
      }

      {
        const observer = new ResizeObserver(measure);
        observer.observe(domTypeGuards.requireElement(list));
        return (): void => {
          observer.disconnect();
        };
      }
    }, [listRef, visible.length]);

    // A new filter or sort is a new list: jump back to the top so the window
    // Never opens mid-list on stale scroll, and drop the old row cursor.
    {
      const resetPickerScroll = useEffectEvent(() => {
        rowVirtualizer.scrollToOffset(0);
        pendingFocusReference.current = undefined;
        activeNoteIdReference.current = undefined;
      });

      useEffect(() => {
        resetPickerScroll();
      }, [resetKey]);
    }

    {
      const showThumbPreview = function showThumbPreview(noteId: number): void {
          setThumbPreview({ noteId, offsetY: 0 });
        },
        hideThumbPreview = function hideThumbPreview(noteId: number): void {
          setThumbPreview(
            (current: ThumbPreview | undefined): ThumbPreview | undefined => {
              if (current?.noteId === noteId) {
                return undefined;
              }
              return current;
            },
          );
        },
        setActiveRow = function setActiveRow(noteId: number | undefined): void {
          activeNoteIdReference.current = noteId;
        },
        // The focused row is the cursor. Moving it scrolls the row into the list
        // Viewport; a row that the virtualizer has not mounted yet is remembered and
        // Focused by its ref callback once it mounts.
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
        registerThumbElement = function registerThumbElement(
          noteId: number,
          element?: LockedHTMLElement | null,
        ): void {
          if (!element) {
            thumbElementsReference.current.delete(noteId);
            return;
          }

          thumbElementsReference.current.set(noteId, element);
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
        },
        // Notes already on the entry are disabled, so walking the list steps over
        // Them instead of parking the cursor on a row that cannot be picked.
        selectableIndex = function selectableIndex(
          from: number,
          direction: number,
        ): number {
          let index = from;

          while (index >= 0 && index < visible.length) {
            if (!addedIds.has(visible[index].id)) {
              return index;
            }

            index += direction;
          }

          return -1;
        },
        pageSizeFor = function pageSizeFor(
          shell: LockedHTMLDivElement | null | undefined,
        ): number {
          return Math.max(1, Math.floor(pageHeightFor(shell) / ROW_ESTIMATE));
        },
        focusVisibleRowAt = function focusVisibleRowAt(index: number): void {
          if (index >= 0) {
            focusRow(visible[index].id);
          }
        },
        focusRowByOffset = function focusRowByOffset(
          currentIndex: number,
          offset: number,
        ): void {
          const nextIndex = selectableIndex(
            moveBaseIndex(currentIndex, offset) + offset,
            stepDirection(offset),
          );
          focusVisibleRowAt(nextIndex);
        },
        moveRowFocus = function moveRowFocus(offset: number): void {
          if (visible.length === 0) {
            return;
          }

          const currentIndex = visible.findIndex(
            (note) => note.id === activeNoteIdReference.current,
          );

          // Up from the first row hands focus back to the filter, like the Table.
          if (offset < 0 && currentIndex === 0) {
            setActiveRow(undefined);
            filterBarRef.current?.focus();
            return;
          }

          focusRowByOffset(currentIndex, offset);
        },
        pageRows = function pageRows(direction: number): void {
          if (visible.length === 0) {
            return;
          }

          const pageSize = pageSizeFor(listRef.current),
            currentIndex = visible.findIndex(
              (note) => note.id === activeNoteIdReference.current,
            ),
            pageTarget = Math.max(
              pageBaseIndex(currentIndex) + direction * pageSize,
              0,
            ),
            boundedTarget = Math.min(pageTarget, visible.length - 1),
            nextIndex = selectableIndex(
              boundedTarget,
              stepDirection(direction),
            );

          focusVisibleRowAt(nextIndex);
        },
        focusEdgeRow = function focusEdgeRow(isLast: boolean): void {
          const selectable = visible.filter((note) => !addedIds.has(note.id));

          if (selectable.length === 0) {
            return;
          }

          let value = 0;
          if (isLast) {
            value = selectable.length - 1;
          }
          focusRow(selectable[value].id);
        },
        applyListboxMove = function applyListboxMove(move: ListboxMove): void {
          if (move.type === "step") {
            moveRowFocus(move.delta);
            return;
          }

          if (move.type === "page") {
            pageRows(move.delta);
            return;
          }

          focusEdgeRow(move.edge === "end");
        },
        doesHandleRowMove = function doesHandleRowMove(
          event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
        ): boolean {
          const move = resolveListboxMove(event, { page: true });

          if (!move) {
            return false;
          }

          event.preventDefault();
          applyListboxMove(move);
          return true;
        },
        // One key handler for the whole list: rows hold the checkbox, so every
        // Navigation key arrives here by bubbling.
        handleListKeyDown = function handleListKeyDown(
          event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
        ): void {
          if (event.metaKey || event.ctrlKey || event.altKey) {
            return;
          }

          const { target } = event;

          if (!isRowCheckboxTarget(target) || doesHandleRowMove(event)) {
            return;
          }

          handleRowEnter(event, target);
        };

      // Keep the preview bubble inside the scrolling list: measure the hovered
      // Thumbnail against the list viewport and shift the bubble so it never
      // Bleeds past the top or bottom edge. Re-clamps on scroll and resize, and
      // Drops the preview when its row scrolls out of the virtual window.
      useEffect((): undefined | (() => void) => {
        if (!thumbPreview) {
          return undefined;
        }

        const preview = thumbPreview,
          shell = listRef.current,
          updatePreviewPosition = function updatePreviewPosition(): void {
            const shellElement = listRef.current,
              thumbElement = thumbElementsReference.current.get(preview.noteId);

            if (!shellElement || !thumbElement) {
              setThumbPreview(undefined);
              return;
            }

            {
              const shellBounds = shellElement.getBoundingClientRect(),
                thumbBounds = thumbElement.getBoundingClientRect(),
                previewHeight = 186,
                desiredTop =
                  thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2,
                minTop = shellBounds.top + PREVIEW_MARGIN,
                maxTop = shellBounds.bottom - previewHeight - PREVIEW_MARGIN,
                clampedTop = Math.min(Math.max(desiredTop, minTop), maxTop),
                offsetY = Math.round(clampedTop - desiredTop);

              setThumbPreview((current) => {
                if (current && current.noteId === preview.noteId) {
                  if (current.offsetY === offsetY) {
                    return current;
                  }
                  return { ...current, offsetY };
                }
                return current;
              });
            }
          },
          resizeObserver = observePreviewResize(shell, updatePreviewPosition);

        updatePreviewPosition();
        shell?.addEventListener("scroll", updatePreviewPosition, {
          passive: true,
        });

        return (): void => {
          shell?.removeEventListener("scroll", updatePreviewPosition);
          resizeObserver?.disconnect();
        };
      }, [listRef, thumbPreview]);

      // `jsdom` (and the first paint before the scroll element is measured) yields
      // No virtual rows; fall back to the plain list so the notes are still
      // Visible and selectable. A measured browser always takes the virtual path.
      return {
        focusFirstRow,
        handleListKeyDown,
        hideThumbPreview,
        registerRowElement,
        registerThumbElement,
        rowVirtualizer,
        scrollbarWidth,
        setActiveRow,
        showThumbPreview,
        thumbPreview,
        totalSize,
        useVirtualList: virtualRows.length > 0,
        virtualRows,
      };
    }
  };

interface ThumbPreview {
  readonly noteId: number;
  readonly offsetY: number;
}

interface UseShowcasePickerListOptions {
  readonly visible: readonly DomainTypes.Note[];
  readonly addedIds: Readonly<Set<number>>;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
  } | null>;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly resetKey: string;
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.

export default useShowcasePickerList;
