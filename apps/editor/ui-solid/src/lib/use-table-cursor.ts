/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Cursor owns focus memory, row virtualization, scrolling and keyboard navigation for one table. */
import { createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import type { VirtualItem } from "@tanstack/virtual-core";
import domTypeGuards from "./dom-guards";
import useVirtualizer from "./use-virtualizer";

type TableCursor = TableViewTypes.TableCursor;

interface UseTableCursorOptions {
  readonly indexRows?: () => readonly DomainTypes.Note[];
  readonly overscan?: number;
  readonly rowHeight?: number;
  readonly rows: () => readonly DomainTypes.Note[];
}

interface FocusRequest {
  readonly after?: () => void;
  readonly pinToTop?: boolean;
  readonly selector?: string;
}

interface PendingFocus {
  readonly after?: () => void;
  readonly noteId: number;
  readonly pinToTop: boolean;
  readonly selector: string | undefined;
}

interface VirtualizerOptionsShape {
  readonly count: number;
  readonly estimateSize: () => number;
  readonly getScrollElement: () => HTMLDivElement | null;
  readonly overscan: number;
  readonly useFlushSync: boolean;
}

interface MoveRowFocusContext {
  readonly clearRowCursor: () => void;
  readonly focusedId: number | undefined;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    request?: FocusRequest,
  ) => void;
  readonly list: readonly DomainTypes.Note[];
  readonly offset: number;
  readonly onAfterFocus?: (noteId: number) => void;
  readonly onBeforeFirst?: () => void;
  readonly rowElementMap: Readonly<Map<number, LockedHTMLElement>>;
}

interface PageRowsContext {
  readonly direction: number;
  readonly focusedId: number | undefined;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    request?: FocusRequest,
  ) => void;
  readonly list: readonly DomainTypes.Note[];
  readonly onAfterFocus?: (noteId: number) => void;
  readonly rowHeight: number;
  readonly rowVirtualizer: TableViewTypes.TableRowVirtualizer;
  readonly scroller: LockedHTMLDivElement | null;
}

const DEFAULT_OVERSCAN = 4,
  DEFAULT_ROW_HEIGHT = 45,
  controlFor = function controlFor(
    row: LockedHTMLElement,
    selector: string | undefined,
  ): LockedHTMLElement | HTMLElement {
    if (selector !== undefined && selector !== "") {
      const found = row.querySelector<HTMLElement>(selector);
      if (found !== null) {
        return found;
      }
    }
    return row;
  },
  focusInside = function focusInside(
    row: LockedHTMLElement,
    selector: string | undefined,
  ): void {
    controlFor(row, selector).focus({ preventScroll: true });
  },
  headerBottomIn = function headerBottomIn(
    scroller: LockedHTMLDivElement,
  ): number {
    return scroller.querySelector("thead")?.getBoundingClientRect().bottom ?? 0;
  },
  visibleTop = function visibleTop(
    scroller: LockedHTMLDivElement,
    row: LockedHTMLElement,
  ): number {
    const header = headerBottomIn(scroller),
      box = row.getBoundingClientRect(),
      frame = scroller.getBoundingClientRect();
    if (box.top < header) {
      return scroller.scrollTop - (header - box.top);
    }
    if (box.bottom > frame.bottom) {
      return scroller.scrollTop + (box.bottom - frame.bottom);
    }
    return scroller.scrollTop;
  },
  pinTop = function pinTop(
    scroller: LockedHTMLDivElement,
    row: LockedHTMLElement,
  ): number {
    return (
      scroller.scrollTop +
      (row.getBoundingClientRect().top - headerBottomIn(scroller))
    );
  },
  resolveRowElement = function resolveRowElement(
    elements: Readonly<Map<number, LockedHTMLElement>>,
    noteId: number | undefined,
    index: number,
  ): LockedHTMLElement | undefined {
    if (index === 0 && noteId !== undefined) {
      return elements.get(noteId) ?? undefined;
    }
    return undefined;
  },
  asScrollDiv = function asScrollDiv(
    element: LockedHTMLDivElement,
  ): HTMLDivElement {
    const html = domTypeGuards.requireHTMLElement(element);
    if (!(html instanceof HTMLDivElement)) {
      throw new TypeError("Expected a div scroll element");
    }
    return html;
  },
  resolveScrollElement = function resolveScrollElement(
    element: LockedHTMLDivElement | null,
  ): HTMLDivElement | null {
    if (element === null) {
      // eslint-disable-next-line unicorn/no-null -- TanStack virtualizer uses null for a detached scroll element.
      return null;
    }
    return asScrollDiv(element);
  },
  scrollAlignment = function scrollAlignment(
    isPinned: boolean,
  ): "start" | "auto" {
    if (isPinned) {
      return "start";
    }
    return "auto";
  },
  baseRowIndex = function baseRowIndex(
    current: number,
    offset: number,
  ): number {
    if (current !== -1) {
      return current;
    }
    if (offset > 0) {
      return -1;
    }
    return 0;
  },
  boundedIndex = function boundedIndex(
    base: number,
    delta: number,
    count: number,
  ): number {
    return Math.min(Math.max(base + delta, 0), count - 1);
  },
  firstIndex = function firstIndex(
    current: number,
    firstVisible: number,
    count: number,
  ): number {
    if (current !== -1) {
      return current;
    }
    return Math.min(Math.max(firstVisible, 0), count - 1);
  },
  shouldVisibleRowFocusLeave = function shouldVisibleRowFocusLeave(options: {
    readonly activeElement: LockedElement | undefined;
    readonly currentIndex: number;
    readonly offset: number;
    readonly rowElement: LockedHTMLElement | undefined;
  }): boolean {
    return (
      options.offset < 0 &&
      options.currentIndex === 0 &&
      options.rowElement !== undefined &&
      options.rowElement === options.activeElement
    );
  },
  createAfter = function createAfter(
    onAfterFocus: ((noteId: number) => void) | undefined,
    targetId: number,
  ): (() => void) | undefined {
    const request: { after?: () => void } = {};
    if (onAfterFocus !== undefined) {
      request.after = (): void => {
        onAfterFocus(targetId);
      };
    }
    return request.after;
  },
  focusMovedRow = function focusMovedRow(
    context: Readonly<MoveRowFocusContext>,
    currentIndex: number,
  ): number {
    const base = baseRowIndex(currentIndex, context.offset),
      targetIndex = boundedIndex(base, context.offset, context.list.length),
      targetId = context.list[targetIndex].id;
    context.focusRowByNoteId(targetId, {
      after: createAfter(context.onAfterFocus, targetId),
    });
    return targetId;
  },
  moveRowFocusInList = function moveRowFocusInList(
    context: Readonly<MoveRowFocusContext>,
  ): number | undefined {
    if (context.list.length === 0) {
      return undefined;
    }
    const currentIndex = context.list.findIndex(
        (note) => note.id === context.focusedId,
      ),
      currentElement = resolveRowElement(
        context.rowElementMap,
        context.focusedId,
        currentIndex,
      );
    if (
      shouldVisibleRowFocusLeave({
        activeElement: document.activeElement ?? undefined,
        currentIndex,
        offset: context.offset,
        rowElement: currentElement,
      })
    ) {
      context.clearRowCursor();
      context.onBeforeFirst?.();
      return undefined;
    }
    return focusMovedRow(context, currentIndex);
  },
  pageRowsInList = function pageRowsInList(
    context: Readonly<PageRowsContext>,
  ): number | undefined {
    if (context.scroller === null || context.list.length === 0) {
      return undefined;
    }
    const currentIndex = context.list.findIndex(
        (note) => note.id === context.focusedId,
      ),
      firstVisible = context.rowVirtualizer.getVirtualItems()[0]?.index ?? 0,
      base = firstIndex(currentIndex, firstVisible, context.list.length),
      header = context.scroller.querySelector("thead")?.offsetHeight ?? 0,
      pageSize = Math.max(
        1,
        Math.floor(
          (context.scroller.clientHeight - header) / context.rowHeight,
        ),
      ),
      target =
        context.list[
          boundedIndex(base, context.direction * pageSize, context.list.length)
        ];
    context.focusRowByNoteId(target.id, {
      after: createAfter(context.onAfterFocus, target.id),
      pinToTop: true,
    });
    return target.id;
  },
  useTableCursor = function useTableCursor(
    options: Readonly<UseTableCursorOptions>,
  ): TableCursor {
    const overscan = options.overscan ?? DEFAULT_OVERSCAN,
      rowHeight = options.rowHeight ?? DEFAULT_ROW_HEIGHT,
      [activeId, setActiveId] = createSignal<number | undefined>(),
      // Bump when the scroller mounts so the virtualizer and width observer rebind.
      [scrollElementVersion, setScrollElementVersion] = createSignal(0),
      focusedId: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      lastActiveId: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      pending: LockedReferenceObject<PendingFocus | undefined> = {
        current: undefined,
      },
      rowsById: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      > = { current: new Map() },
      scrollElementValue: LockedReferenceObject<LockedHTMLDivElement | null> = {
        // eslint-disable-next-line unicorn/no-null -- DOM reference uses null until the scroller mounts.
        current: null,
      },
      scrollReference: LockedReferenceObject<LockedHTMLDivElement | null> = {
        get current(): LockedHTMLDivElement | null {
          scrollElementVersion();
          return scrollElementValue.current;
        },
        set current(element: LockedHTMLDivElement | null) {
          scrollElementValue.current = element;
          setScrollElementVersion((version) => version + 1);
        },
      },
      // Imperative cursor methods read these caches so handlers and effect
      // Callbacks never touch reactive accessors outside a tracking scope.
      rowsCache: LockedReferenceObject<readonly DomainTypes.Note[]> = {
        current: [],
      },
      navigationRowsCache: LockedReferenceObject<readonly DomainTypes.Note[]> =
        { current: [] },
      rowsSnapshot = createMemo(() => {
        const rows = options.rows();
        rowsCache.current = rows;
        if (options.indexRows === undefined) {
          navigationRowsCache.current = rows;
        } else {
          navigationRowsCache.current = options.indexRows();
        }
        return rows;
      }),
      getVirtualizerOptions =
        function getVirtualizerOptions(): VirtualizerOptionsShape {
          const currentScrollElement: LockedHTMLDivElement | null =
            scrollReference.current;
          return {
            count: rowsSnapshot().length,
            estimateSize: (): number => rowHeight,
            getScrollElement: (): HTMLDivElement | null =>
              resolveScrollElement(currentScrollElement),
            overscan,
            useFlushSync: false,
          };
        },
      rowVirtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>(
        getVirtualizerOptions,
      ),
      virtualRows = createMemo<readonly Readonly<VirtualItem>[]>(() =>
        rowVirtualizer.getVirtualItems(),
      ),
      topSpacerHeight = createMemo(() => virtualRows()[0]?.start ?? 0),
      bottomSpacerHeight = createMemo(() => {
        const last = virtualRows().at(-1);
        if (last === undefined) {
          return 0;
        }
        return rowVirtualizer.getTotalSize() - last.end;
      }),
      setActiveNoteId = function setActiveNoteId(
        updater:
          | number
          | undefined
          | ((current: number | undefined) => number | undefined),
      ): void {
        if (typeof updater === "function") {
          setActiveId((current) => updater(current));
          return;
        }
        setActiveId(updater);
      },
      setCursor = function setCursor(id: number | undefined): void {
        focusedId.current = id;
        lastActiveId.current = id;
        setActiveId(id);
      },
      markActiveNote = function markActiveNote(id: number): void {
        lastActiveId.current = id;
        setActiveId(id);
      },
      clearRowCursor = function clearRowCursor(): void {
        focusedId.current = undefined;
        setActiveId(undefined);
      },
      cancelPendingFocus = function cancelPendingFocus(): void {
        pending.current = undefined;
      },
      ensureRowVisible = function ensureRowVisible(
        row: LockedHTMLElement,
      ): void {
        const scroller = scrollElementValue.current;
        if (scroller === null) {
          return;
        }
        Reflect.set(scroller, "scrollTop", visibleTop(scroller, row));
      },
      pinRowToTop = function pinRowToTop(row: LockedHTMLElement): void {
        const scroller = scrollElementValue.current;
        if (scroller === null) {
          return;
        }
        Reflect.set(scroller, "scrollTop", pinTop(scroller, row));
      },
      activate = function activate(
        id: number,
        row: LockedHTMLElement,
        request: FocusRequest,
      ): void {
        focusInside(row, request.selector);
        setCursor(id);
        if (request.pinToTop === true) {
          pinRowToTop(row);
        } else {
          ensureRowVisible(row);
        }
        request.after?.();
      },
      activateWhenConnected = function activateWhenConnected(
        noteId: number,
        element: LockedHTMLElement,
        request: PendingFocus,
      ): void {
        if (element.isConnected) {
          pending.current = undefined;
          activate(noteId, element, request);
          return;
        }
        // Solid's row ref runs before the row joins the document, where layout
        // Reads return zeroes. Wait one task so focus and scroll see real geometry.
        queueMicrotask((): void => {
          if (
            pending.current !== request ||
            rowsById.current.get(noteId) !== element ||
            !element.isConnected
          ) {
            return;
          }
          pending.current = undefined;
          activate(noteId, element, request);
        });
      },
      queueByNoteId = function queueByNoteId(
        id: number,
        request: FocusRequest,
      ): void {
        const index = navigationRowsCache.current.findIndex(
          (note) => note.id === id,
        );
        if (index === -1) {
          return;
        }
        pending.current = {
          after: request.after,
          noteId: id,
          pinToTop: request.pinToTop === true,
          selector: request.selector,
        };
        lastActiveId.current = id;
        setActiveId(id);
        rowVirtualizer.scrollToIndex(index, {
          align: scrollAlignment(request.pinToTop === true),
        });
      },
      requestFocus = function requestFocus(
        noteId: number | undefined,
        request: FocusRequest = {},
      ): void {
        if (noteId === undefined) {
          return;
        }
        const existing = rowsById.current.get(noteId);
        if (existing !== undefined) {
          activate(noteId, existing, request);
          return;
        }
        queueByNoteId(noteId, request);
      },
      focusRowByNoteId = function focusRowByNoteId(
        noteId: number | undefined,
        request?: FocusRequest,
      ): void {
        requestFocus(noteId, request);
      },
      focusFirstRow = function focusFirstRow(): void {
        const first = navigationRowsCache.current.at(0);
        if (first !== undefined) {
          focusRowByNoteId(first.id);
        }
      },
      focusLastRow = function focusLastRow(): void {
        const last = navigationRowsCache.current.at(-1);
        if (last !== undefined) {
          focusRowByNoteId(last.id);
        }
      },
      registerRowElement = function registerRowElement(
        noteId: number,
        element: LockedHTMLElement | null | undefined,
      ): void {
        if (element === null || element === undefined) {
          rowsById.current.delete(noteId);
          return;
        }
        rowsById.current.set(noteId, element);
        const waiting = pending.current;
        if (waiting?.noteId === noteId) {
          activateWhenConnected(noteId, element, waiting);
        } else if (
          focusedId.current === noteId &&
          document.activeElement === document.body &&
          element.isConnected
        ) {
          element.focus({ preventScroll: true });
        }
      },
      moveRowFocus = function moveRowFocus(
        offset: number,
        moveOptions: {
          readonly onAfterFocus?: (noteId: number) => void;
          readonly onBeforeFirst?: () => void;
        } = {},
      ): number | undefined {
        return moveRowFocusInList({
          clearRowCursor,
          focusRowByNoteId,
          focusedId: focusedId.current,
          list: navigationRowsCache.current,
          offset,
          onAfterFocus: moveOptions.onAfterFocus,
          onBeforeFirst: moveOptions.onBeforeFirst,
          rowElementMap: rowsById.current,
        });
      },
      pageRows = function pageRows(
        direction: number,
        pageOptions: {
          readonly onAfterFocus?: (noteId: number) => void;
        } = {},
      ): number | undefined {
        return pageRowsInList({
          direction,
          focusRowByNoteId,
          focusedId: focusedId.current,
          list: navigationRowsCache.current,
          onAfterFocus: pageOptions.onAfterFocus,
          rowHeight,
          rowVirtualizer,
          scroller: scrollElementValue.current,
        });
      },
      revealRow = function revealRow(noteId: number): void {
        const index = rowsCache.current.findIndex((note) => note.id === noteId);
        if (index === -1) {
          return;
        }
        {
          const row = rowsById.current.get(noteId);
          if (row !== undefined) {
            ensureRowVisible(row);
            return;
          }
        }
        rowVirtualizer.scrollToIndex(index, { align: "center" });
      };

    return {
      activeNoteId: activeId,
      bottomSpacerHeight,
      cancelPendingFocus,
      clearRowCursor,
      ensureRowVisible,
      focusFirstRow,
      focusLastRow,
      focusRowByNoteId,
      focusedRowIdRef: focusedId,
      lastActiveNoteIdRef: lastActiveId,
      markActiveNote,
      moveRowFocus,
      pageRows,
      pinRowToTop,
      registerRowElement,
      requestFocus,
      revealRow,
      rowElementMapRef: rowsById,
      rowVirtualizer,
      scrollRef: scrollReference,
      setActiveNoteId,
      topSpacerHeight,
      virtualRows,
    };
  };

export default useTableCursor;
