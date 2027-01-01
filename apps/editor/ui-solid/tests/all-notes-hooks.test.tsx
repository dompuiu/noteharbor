/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- All notes hook tests drive reactive inputs, DOM focus and window key events directly. */
import { type Mock, describe, expect, test, vi } from "vitest";
import { createRoot, createSignal } from "solid-js";
import useWindowShortcuts, {
  type WindowKeyHandler,
} from "../src/lib/use-window-shortcuts";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import type { VirtualItem } from "@tanstack/virtual-core";
import allNotesTableEffects from "../src/lib/use-all-notes-table-effects";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import noop from "./support/noop";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useAllNotesData from "../src/lib/use-all-notes-data";
import useAllNotesKeyboard from "../src/lib/use-all-notes-keyboard";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

type CursorStub = Omit<
  TableViewTypes.TableCursor,
  | "cancelPendingFocus"
  | "clearRowCursor"
  | "focusFirstRow"
  | "focusLastRow"
  | "focusRowByNoteId"
  | "moveRowFocus"
  | "pageRows"
> & {
  readonly cancelPendingFocus: Mock<() => void>;
  readonly clearRowCursor: Mock<() => void>;
  readonly focusFirstRow: Mock<() => void>;
  readonly focusLastRow: Mock<() => void>;
  readonly focusRowByNoteId: Mock<(id: number | undefined) => void>;
  readonly moveRowFocus: Mock<
    (
      delta: number,
      options?: {
        readonly onAfterFocus?: (noteId: number) => void;
        readonly onBeforeFirst?: () => void;
      },
    ) => number | undefined
  >;
  readonly pageRows: Mock<
    (
      delta: number,
      options?: { readonly onAfterFocus?: (noteId: number) => void },
    ) => number | undefined
  >;
};

type PanStub = Omit<TableViewTypes.ColumnPan, "panColumnsBy"> & {
  readonly panColumnsBy: Mock<(delta: number) => boolean>;
};

type FindStub = Omit<TableViewTypes.TableFindController, "handleShortcut"> & {
  readonly handleShortcut: Mock<(event: unknown) => boolean>;
};

const { getAllNotes } = apiModule,
  {
    shouldIgnoreDocumentFocus,
    useAllNotesDocumentFocus,
    useAllNotesSlideshowRestore,
    useAllNotesStaleCursor,
  } = allNotesTableEffects,
  { makeCollection, makeCondition, makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  ACTIVE_NOTE_ID = 5,
  NOTE_ID = 5,
  PAN_STEP = 200,
  emptyActiveNoteId = function emptyActiveNoteId(): number | undefined {
    return;
  },
  settle = async function settle(): Promise<void> {
    await Promise.resolve();
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, 0);
    });
    await resolveStagedWrites();
  },
  makeCursor = function makeCursor(
    activeNoteId: () => number | undefined = emptyActiveNoteId,
  ): CursorStub {
    return {
      activeNoteId,
      bottomSpacerHeight: (): number => 0,
      cancelPendingFocus: vi.fn<() => void>(),
      clearRowCursor: vi.fn<() => void>(),
      ensureRowVisible: noop,
      focusFirstRow: vi.fn<() => void>(),
      focusLastRow: vi.fn<() => void>(),
      focusRowByNoteId: vi.fn<(id: number | undefined) => void>(),
      focusedRowIdRef: { current: undefined },
      lastActiveNoteIdRef: { current: undefined },
      markActiveNote: noop,
      moveRowFocus: vi.fn<
        (
          delta: number,
          options?: {
            readonly onAfterFocus?: (noteId: number) => void;
            readonly onBeforeFirst?: () => void;
          },
        ) => number | undefined
      >(),
      pageRows:
        vi.fn<
          (
            delta: number,
            options?: { readonly onAfterFocus?: (noteId: number) => void },
          ) => number | undefined
        >(),
      pinRowToTop: noop,
      registerRowElement: noop,
      requestFocus: noop,
      revealRow: noop,
      rowElementMapRef: { current: new Map<number, LockedHTMLElement>() },
      rowVirtualizer: {
        getTotalSize: (): number => 0,
        getVirtualItems: (): readonly Readonly<VirtualItem>[] => [],
        options: {
          count: 0,
          estimateSize: (): number => 0,
          getScrollElement: (): HTMLDivElement => document.createElement("div"),
        },
        renderVersion: (): number => 0,
        scrollToIndex: noop,
        scrollToOffset: noop,
      },
      scrollRef: { current: document.createElement("div") },
      setActiveNoteId: noop,
      topSpacerHeight: (): number => 0,
      virtualRows: (): readonly Readonly<VirtualItem>[] => [],
    };
  },
  makePan = function makePan(): PanStub {
    return {
      columnPanAvailable: (): boolean => false,
      handleColumnPanClickCapture: noop,
      handleColumnPanMouseDown: noop,
      handleColumnPanPointerDown: noop,
      handleColumnPanPointerEnd: noop,
      handleColumnPanPointerMove: noop,
      panColumnsBy: vi.fn<(delta: number) => boolean>(() => true),
      panColumnsToEdge: (): boolean => false,
      resetColumnScroll: noop,
      scrollHandlers: {
        onClickCapture: noop,
        onLostPointerCapture: noop,
        onMouseDown: noop,
        onPointerCancel: noop,
        onPointerDown: noop,
        onPointerMove: noop,
        onPointerUp: noop,
      },
      syncColumnScroll: (): boolean => false,
    };
  },
  createFindBarProperties =
    function createFindBarProperties(): TableViewTypes.TableFindBarProperties {
      return {
        canSearchAll: false,
        currentIndex: 0,
        filtersActive: false,
        inputRef: { current: document.createElement("input") },
        matchCount: 0,
        onClose: noop,
        onQueryChange: noop,
        onSearchAll: noop,
        onStep: noop,
        pending: false,
        query: "",
      };
    },
  makeFind = function makeFind(): FindStub {
    return {
      barProps: createFindBarProperties,
      canSearchAll: (): boolean => false,
      close: noop,
      currentIndex: (): number => 0,
      currentMatchId: (): number | undefined => undefined,
      handleShortcut: vi.fn<(event: unknown) => boolean>(() => false),
      inputRef: { current: document.createElement("input") },
      isOpen: (): boolean => false,
      marksByNoteId: (): Readonly<
        Map<number, Readonly<Record<string, readonly string[]>>>
      > => new Map(),
      matches: (): readonly DomainTypes.Note[] => [],
      open: noop,
      pending: (): boolean => false,
      query: (): string => "",
      queryActive: (): boolean => false,
      searchAll: noop,
      setQuery: noop,
      status: (): string => "",
      step: noop,
    };
  },
  focusEventFor = function focusEventFor(target: EventTarget): FocusEvent {
    const event = new FocusEvent("focusin", { bubbles: true });
    Object.defineProperty(event, "target", {
      configurable: true,
      value: target,
    });
    return event;
  },
  dispatchKeyEvent = function dispatchKeyEvent(
    target: EventTarget,
    key: string,
    options: Readonly<{
      altKey?: boolean;
      ctrlKey?: boolean;
      metaKey?: boolean;
      modifiers?: boolean;
      shiftKey?: boolean;
    }> = {},
  ): { readonly prevent: Mock<() => void> } {
    const event = new KeyboardEvent("keydown", {
        altKey: options.altKey ?? false,
        bubbles: true,
        cancelable: true,
        ctrlKey: options.ctrlKey ?? false,
        key,
        metaKey: options.metaKey ?? false,
        shiftKey: options.shiftKey ?? false,
      }),
      prevent = vi.spyOn(event, "preventDefault");
    if (options.modifiers === true) {
      vi.spyOn(event, "getModifierState").mockReturnValue(true);
    }
    target.dispatchEvent(event);
    return { prevent };
  },
  requireData = function requireData(state: {
    readonly data?: ReturnType<typeof useAllNotesData>;
  }): ReturnType<typeof useAllNotesData> {
    if (state.data === undefined) {
      throw new Error("Expected all-notes data");
    }
    return state.data;
  },
  runLoadDataTest = async function runLoadDataTest(): Promise<void> {
    vi.clearAllMocks();
    const [collections, setCollections] = createSignal<
        ReturnType<typeof makeCollection>[]
      >([]),
      [collectionsError, setCollectionsError] = createSignal(""),
      [loadingCollections, setLoadingCollections] = createSignal(true),
      state: { data?: ReturnType<typeof useAllNotesData> } = {},
      Probe = function Probe(): JSX.Element {
        state.data = useAllNotesData({
          collections,
          collectionsError,
          loadingCollections,
        });
        return <output>{String(state.data.loading())}</output>;
      },
      rendered = render(() => <Probe />);
    flushStagedWrites();

    expect(requireData(state).loading()).toBe(true);

    setCollectionsError("bad collections");
    setLoadingCollections(false);
    flushStagedWrites();

    expect(requireData(state).loading()).toBe(false);
    expect(getAllNotes).not.toHaveBeenCalled();

    setCollectionsError("");
    flushStagedWrites();

    expect(requireData(state).notes()).toStrictEqual([]);
    expect(requireData(state).loading()).toBe(false);

    vi.mocked(getAllNotes).mockResolvedValue({ notes: [makeNote({ id: 1 })] });
    setCollections([makeCollection({ id: 9 })]);
    flushStagedWrites();

    expect(requireData(state).loading()).toBe(true);

    await settle();
    setCollections([makeCollection({ id: 8 })]);
    flushStagedWrites();
    requireData(state).reload();
    flushStagedWrites();
    await settle();

    expect(requireData(state).reloadToken()).toBeGreaterThanOrEqual(1);

    requireData(state).setNotes([makeNote({ id: NOTE_ID })]);
    flushStagedWrites();

    expect(
      requireData(state)
        .notes()
        .map((note) => note.id),
    ).toContain(NOTE_ID);

    requireData(state).setNotes((current) => [...current, makeNote({ id: 6 })]);
    flushStagedWrites();

    expect(requireData(state).notes()).toHaveLength(2);

    rendered.unmount();
  },
  runLoadErrorTest = async function runLoadErrorTest(): Promise<void> {
    vi.mocked(getAllNotes).mockRejectedValueOnce(new Error("boom"));
    const state: { data?: ReturnType<typeof useAllNotesData> } = {},
      [list, setList] = createSignal([makeCollection({ id: 9 })]),
      Probe = function Probe(): JSX.Element {
        state.data = useAllNotesData({
          collections: list,
          collectionsError: () => "",
          loadingCollections: () => false,
        });
        return <output>x</output>;
      },
      rendered = render(() => <Probe />);
    await settle();

    expect(requireData(state).loadError()).toBe("boom");

    setList([]);
    flushStagedWrites();

    expect(requireData(state).notes()).toStrictEqual([]);

    rendered.unmount();
  },
  runUnmountedLoadFailureTest =
    async function runUnmountedLoadFailureTest(): Promise<void> {
      const pending: {
          reject?: (error: unknown) => void;
        } = {},
        promise = new Promise<Awaited<ReturnType<typeof getAllNotes>>>(
          (_resolve, reject) => {
            pending.reject = reject;
          },
        ),
        state: { data?: ReturnType<typeof useAllNotesData> } = {},
        Probe = function Probe(): JSX.Element {
          state.data = useAllNotesData({
            collections: () => [makeCollection({ id: 1 })],
            collectionsError: () => "",
            loadingCollections: () => false,
          });
          return <output>x</output>;
        };
      vi.mocked(getAllNotes).mockReturnValueOnce(promise);
      {
        const rendered = render(() => <Probe />);
        flushStagedWrites();
        rendered.unmount();
      }
      pending.reject?.(new Error("late load failure"));
      await settle();

      expect(requireData(state).loadError()).toBe("");
    },
  runLoadReasonTest = async function runLoadReasonTest(): Promise<void> {
    vi.mocked(getAllNotes).mockRejectedValueOnce(
      Object.assign(new Error("down"), { reason: "database" }),
    );
    const state: { data?: ReturnType<typeof useAllNotesData> } = {},
      Probe = function Probe(): JSX.Element {
        state.data = useAllNotesData({
          collections: () => [makeCollection({ id: 1 })],
          collectionsError: () => "",
          loadingCollections: () => false,
        });
        return <output>x</output>;
      },
      rendered = render(() => <Probe />);
    await settle();

    expect(requireData(state).loadError()).toBe("");

    rendered.unmount();
  },
  runFocusEffectsTest = function runFocusEffectsTest(): void {
    vi.useFakeTimers();
    const frames: FrameRequestCallback[] = [],
      request = vi
        .spyOn(globalThis, "requestAnimationFrame")
        .mockImplementation((callback) => {
          frames.push(callback);
          return 1;
        }),
      cancel = vi.spyOn(globalThis, "cancelAnimationFrame"),
      [conditions, setConditions] = createSignal([
        makeCondition({ field: "serial", value: "1" }),
      ]),
      [notes, setNotes] = createSignal([
        makeNote({ id: 1 }),
        makeNote({ id: 2 }),
      ]),
      [slideshowActive, setSlideshowActive] = createSignal(true),
      cursor = makeCursor(),
      previous = { current: true },
      state: { dispose?: () => void } = {},
      table = document.createElement("table"),
      row = document.createElement("tr"),
      button = document.createElement("button"),
      find = document.createElement("div"),
      sidebar = document.createElement("div"),
      rail = document.createElement("div"),
      textNode = document.createTextNode("x"),
      standalone = document.createElement("button"),
      Probe = function Probe(): JSX.Element {
        useAllNotesStaleCursor({
          conditions,
          cursor,
          sortDirection: () => "asc",
          sortKey: (): undefined => undefined,
          visibleColumnKeys: () => ["serial"],
        });
        useAllNotesDocumentFocus(cursor);
        useAllNotesSlideshowRestore({
          cursor,
          notes,
          previousSlideshowActiveRef: previous,
          slideshowActive,
        });
        return <div />;
      };
    cursor.lastActiveNoteIdRef.current = 1;
    createRoot((dispose): void => {
      state.dispose = dispose;
      render(() => <Probe />);
    });
    flushStagedWrites();

    expect(cursor.cancelPendingFocus).toHaveBeenCalled();
    expect(cursor.clearRowCursor).toHaveBeenCalled();

    row.setAttribute("class", "table-row-link");
    row.append(button);
    table.append(row);
    find.setAttribute("class", "table-find-bar");
    sidebar.id = "app-sidebar";
    rail.setAttribute("class", "table-rail");
    document.body.append(table, find, sidebar, rail);

    expect(shouldIgnoreDocumentFocus(focusEventFor(textNode))).toBe(true);
    expect(shouldIgnoreDocumentFocus(focusEventFor(row))).toBe(true);
    expect(shouldIgnoreDocumentFocus(focusEventFor(find))).toBe(true);
    expect(shouldIgnoreDocumentFocus(focusEventFor(sidebar))).toBe(true);
    expect(shouldIgnoreDocumentFocus(focusEventFor(rail))).toBe(true);
    expect(shouldIgnoreDocumentFocus(focusEventFor(document.body))).toBe(true);

    document.body.append(standalone);

    expect(shouldIgnoreDocumentFocus(focusEventFor(standalone))).toBe(false);

    cursor.clearRowCursor.mockClear();
    standalone.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));

    expect(cursor.clearRowCursor).toHaveBeenCalledTimes(1);

    row.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));

    expect(cursor.clearRowCursor).toHaveBeenCalledTimes(1);

    standalone.remove();
    document.body.dispatchEvent(new FocusEvent("focusin", { bubbles: false }));
    // Slideshow toggles off then on/off while note exists or not.
    setSlideshowActive(false);
    flushStagedWrites();

    expect(previous.current).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);

    frames.at(-1)?.(0);

    expect(cursor.focusRowByNoteId).toHaveBeenCalledWith(1);

    request.mockClear();
    setSlideshowActive(true);
    flushStagedWrites();
    setSlideshowActive(false);
    flushStagedWrites();

    expect(request).toHaveBeenCalledTimes(1);

    // Cleanup cancellation path when effect invalidated.
    setSlideshowActive(true);
    flushStagedWrites();
    setSlideshowActive(false);
    flushStagedWrites();
    setSlideshowActive(true);
    flushStagedWrites();

    expect(cancel).toHaveBeenCalled();

    setNotes([makeNote({ id: 2 })]);
    setSlideshowActive(false);
    flushStagedWrites();

    expect(cursor.focusRowByNoteId).toHaveBeenCalledTimes(1);

    cursor.lastActiveNoteIdRef.current = undefined;
    setSlideshowActive(true);
    flushStagedWrites();
    setSlideshowActive(false);
    flushStagedWrites();
    setConditions([]);
    setNotes([]);
    flushStagedWrites();
    state.dispose?.();
    request.mockRestore();
    cancel.mockRestore();
    table.remove();
    find.remove();
    sidebar.remove();
    rail.remove();
    vi.useRealTimers();
  },
  runKeyboardTest = function runKeyboardTest(): void {
    const [hasActiveFilters, setHasActiveFilters] = createSignal(false),
      [slideshowActive, setSlideshowActive] = createSignal(false),
      [showShortcutsHelp, setShowShortcutsHelpSignal] = createSignal(false),
      activeNoteState: { current: number | undefined } = {
        current: undefined,
      },
      readActiveNoteId = function readActiveNoteId(): number | undefined {
        return activeNoteState.current;
      },
      cursor = makeCursor(readActiveNoteId),
      pan = makePan(),
      find = makeFind(),
      filterFocus = vi.fn<() => void>(),
      anchorFocus = vi.fn<() => void>(),
      onClearFilters = vi.fn<() => void>(),
      setShowShortcutsHelp = vi.fn<(isOpen: boolean) => void>(),
      openCreateNote = vi.fn<() => void>(),
      editNote = vi.fn<(noteId: number) => void>(),
      deleteNote = vi.fn<(noteId: number) => void>(),
      copyNote = vi.fn<(note: DomainTypes.Note) => void>(),
      notes = [makeNote({ id: ACTIVE_NOTE_ID })],
      rowActionsMenu = { open: vi.fn<() => void>() },
      rowActionsMap = new Map([[ACTIVE_NOTE_ID, rowActionsMenu]]),
      focusedRowIdReference: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      editable = document.createElement("input"),
      sidebar = document.createElement("div"),
      overlay = document.createElement("div"),
      anchor = document.createElement("button"),
      [editorOverlayOpen, setEditorOverlayOpen] = createSignal(false),
      [allowCreateNote, setAllowCreateNote] = createSignal(true),
      Probe = function Probe(): JSX.Element {
        useAllNotesKeyboard({
          allowCreateNote,
          columnPan: pan,
          copyNote,
          cursor,
          deleteNote,
          editNote,
          editorOverlayOpen,
          filterBarRef: { current: { focus: filterFocus } },
          find,
          focusedRowIdRef: focusedRowIdReference,
          hasActiveFilters,
          onClearFilters,
          openCreateNote,
          orderedNotes: (): readonly DomainTypes.Note[] => notes,
          rowActionsMenuMapRef: { current: rowActionsMap },
          setShowShortcutsHelp,
          showShortcutsHelp,
          slideshowActive,
          tableFocusAnchorRef: { current: anchor },
        });
        return <div />;
      },
      rendered = render(() => <Probe />);
    vi.spyOn(anchor, "focus").mockImplementation(anchorFocus);
    flushStagedWrites();
    sidebar.id = "app-sidebar";
    overlay.setAttribute("role", "menu");
    document.body.append(editable, sidebar, overlay);
    // Ignored branches.
    setSlideshowActive(true);
    flushStagedWrites();
    dispatchKeyEvent(document.body, "?");

    expect(setShowShortcutsHelp).not.toHaveBeenCalled();

    setSlideshowActive(false);
    flushStagedWrites();
    setShowShortcutsHelpSignal(true);
    flushStagedWrites();
    dispatchKeyEvent(document.body, "?");

    expect(setShowShortcutsHelp).not.toHaveBeenCalled();

    setShowShortcutsHelpSignal(false);
    flushStagedWrites();
    dispatchKeyEvent(overlay, "?");
    overlay.remove();

    expect(setShowShortcutsHelp).not.toHaveBeenCalled();

    find.handleShortcut.mockReturnValueOnce(true);
    dispatchKeyEvent(document.body, "ArrowDown");

    expect(cursor.moveRowFocus).not.toHaveBeenCalled();

    dispatchKeyEvent(sidebar, "?");

    expect(setShowShortcutsHelp).not.toHaveBeenCalled();

    dispatchKeyEvent(document.body, "?", { metaKey: true });
    dispatchKeyEvent(editable, "?");

    expect(setShowShortcutsHelp).not.toHaveBeenCalled();

    {
      const help = dispatchKeyEvent(document.body, "?");

      expect(setShowShortcutsHelp).toHaveBeenCalledWith(true);
      expect(help.prevent).toHaveBeenCalled();
    }

    {
      const slash = dispatchKeyEvent(document.body, "/");

      expect(filterFocus).toHaveBeenCalled();
      expect(slash.prevent).toHaveBeenCalled();
    }

    activeNoteState.current = ACTIVE_NOTE_ID;
    flushStagedWrites();
    dispatchKeyEvent(editable, "Escape");

    expect(cursor.clearRowCursor).not.toHaveBeenCalled();

    dispatchKeyEvent(document.body, "Escape");

    expect(cursor.clearRowCursor).toHaveBeenCalled();
    expect(anchorFocus).toHaveBeenCalled();

    activeNoteState.current = undefined;
    flushStagedWrites();
    setHasActiveFilters(true);
    flushStagedWrites();
    dispatchKeyEvent(document.body, "Escape");

    expect(onClearFilters).toHaveBeenCalled();

    cursor.moveRowFocus.mockClear();
    dispatchKeyEvent(document.body, "ArrowDown");

    expect(cursor.moveRowFocus).toHaveBeenCalledWith(1, expect.any(Object));

    {
      const downOptions = cursor.moveRowFocus.mock.calls.at(-1)?.[1];

      downOptions?.onBeforeFirst?.();
    }

    expect(filterFocus).toHaveBeenCalledTimes(2);

    dispatchKeyEvent(document.body, "k");

    expect(cursor.moveRowFocus).toHaveBeenLastCalledWith(
      -1,
      expect.any(Object),
    );

    dispatchKeyEvent(document.body, "PageDown");

    expect(cursor.pageRows).toHaveBeenCalledWith(1);

    dispatchKeyEvent(document.body, "PageUp");

    expect(cursor.pageRows).toHaveBeenCalledWith(-1);

    dispatchKeyEvent(document.body, "Home");

    expect(cursor.focusFirstRow).toHaveBeenCalled();

    dispatchKeyEvent(document.body, "End");

    expect(cursor.focusLastRow).toHaveBeenCalled();

    dispatchKeyEvent(document.body, "ArrowDown", { shiftKey: true });
    pan.panColumnsBy.mockClear();
    {
      const right = dispatchKeyEvent(document.body, "ArrowRight");

      expect(pan.panColumnsBy).toHaveBeenCalledWith(PAN_STEP);
      expect(right.prevent).toHaveBeenCalled();
    }

    dispatchKeyEvent(document.body, "h");

    expect(pan.panColumnsBy).toHaveBeenCalledWith(-PAN_STEP);

    pan.panColumnsBy.mockReturnValue(false);
    {
      const noPan = dispatchKeyEvent(document.body, "l");

      expect(noPan.prevent).not.toHaveBeenCalled();
    }

    dispatchKeyEvent(document.body, "ArrowRight", { modifiers: true });
    dispatchKeyEvent(document.body, "q");
    setEditorOverlayOpen(true);
    flushStagedWrites();
    dispatchKeyEvent(document.body, "a");

    expect(openCreateNote).not.toHaveBeenCalled();

    setEditorOverlayOpen(false);
    flushStagedWrites();
    setAllowCreateNote(false);
    flushStagedWrites();
    dispatchKeyEvent(document.body, "a");

    expect(openCreateNote).not.toHaveBeenCalled();

    setAllowCreateNote(true);
    flushStagedWrites();
    dispatchKeyEvent(document.body, "a");

    expect(openCreateNote).toHaveBeenCalledTimes(1);

    {
      const row = document.createElement("tr");
      row.tabIndex = 0;
      document.body.append(row);
      cursor.rowElementMapRef.current.set(ACTIVE_NOTE_ID, row);
      focusedRowIdReference.current = ACTIVE_NOTE_ID;
      row.focus();
      flushStagedWrites();
      dispatchKeyEvent(row, "o");

      expect(rowActionsMenu.open).toHaveBeenCalledTimes(1);

      rowActionsMap.delete(ACTIVE_NOTE_ID);
      dispatchKeyEvent(row, "o");
      rowActionsMap.set(ACTIVE_NOTE_ID, rowActionsMenu);
      dispatchKeyEvent(row, "e");
      dispatchKeyEvent(row, "d");
      dispatchKeyEvent(row, "c");
      dispatchKeyEvent(row, "x");

      expect(editNote).toHaveBeenCalledWith(ACTIVE_NOTE_ID);
      expect(deleteNote).toHaveBeenCalledWith(ACTIVE_NOTE_ID);
      expect(copyNote).toHaveBeenCalledWith(notes[0]);

      focusedRowIdReference.current = undefined;
      flushStagedWrites();
      dispatchKeyEvent(row, "e");
      dispatchKeyEvent(row, "o");

      expect(editNote).toHaveBeenCalledTimes(1);

      focusedRowIdReference.current = 999;
      flushStagedWrites();
      dispatchKeyEvent(row, "o");
      dispatchKeyEvent(row, "e");
      row.remove();
    }
    rendered.unmount();
    editable.remove();
    sidebar.remove();
  },
  runWindowShortcutsTest = function runWindowShortcutsTest(): void {
    const calls: string[] = [],
      direct: { current?: () => void } = {},
      Probe = function Probe(): JSX.Element {
        useWindowShortcuts([
          (event: LockedDOMKeyboardEvent): void => {
            calls.push(`direct:${event.key}`);
          },
        ]);
        return <div />;
      },
      first = render(() => <Probe />);
    dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));

    expect(calls).toStrictEqual(["direct:a"]);

    first.unmount();
    {
      const accessorSource =
          function accessorSource(): readonly WindowKeyHandler[] {
            return [
              (event: LockedDOMKeyboardEvent): void => {
                calls.push(`accessor:${event.key}`);
              },
            ];
          },
        Probe2 = function Probe2(): JSX.Element {
          useWindowShortcuts(accessorSource);
          return <div />;
        },
        rendered = render(() => <Probe2 />);
      dispatchEvent(new KeyboardEvent("keydown", { key: "b" }));

      expect(calls).toStrictEqual(["direct:a", "accessor:b"]);

      rendered.unmount();
    }
    direct.current?.();
  };

describe("all notes hooks", () => {
  test("loads all notes across loading, error, empty, reload and setter states", async () => {
    expect.hasAssertions();

    await runLoadDataTest();
    await runLoadErrorTest();
    await runLoadReasonTest();
    await runUnmountedLoadFailureTest();
  });

  test("ignores non-table focus and manages stale cursor, focused docs and slideshow restore", () => {
    expect.hasAssertions();

    runFocusEffectsTest();
  });

  test("handles all notes keyboard shortcuts, listbox navigation, pan and escape", () => {
    expect.hasAssertions();

    runKeyboardTest();
  });

  test("window shortcuts run direct and accessor handler sources", () => {
    expect.hasAssertions();

    runWindowShortcutsTest();
  });
});
