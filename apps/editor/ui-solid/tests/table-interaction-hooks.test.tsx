/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Interaction hook tests drive DOM focus, row handlers, drag events and window key maps directly. */
import { type Mock, describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import fixturesModule from "./support/fixtures";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useTableFocusGlue from "../src/lib/use-table-focus-glue";
import useTableRowHandlers from "../src/lib/use-table-row-handlers";
import useTableRowsDrag from "../src/lib/use-table-rows-drag";

type ActiveNoteUpdater = Parameters<
  TableViewTypes.TableCursor["setActiveNoteId"]
>[0];
type TestDragEvent = Omit<LockedDOMDragEvent, "currentTargetTag">;
type TestFocusEvent = Omit<LockedDOMFocusEvent, "currentTargetTag">;
type TestKeyboardEvent = Omit<LockedDOMKeyboardEvent, "currentTargetTag">;
type TestMouseEvent = Omit<LockedDOMMouseEvent, "currentTargetTag">;

interface DragEventOverrides {
  readonly clientY?: number;
  readonly currentTarget?: LockedEventTarget;
  readonly dataTransfer?: LockedDataTransfer | null;
  readonly defaultPrevented?: boolean;
  readonly relatedTarget?: LockedEventTarget | null;
}

interface RectStub {
  readonly bottom: number;
  readonly height: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
}

interface RowVirtualizerStub extends TableViewTypes.TableRowVirtualizer {
  readonly getTotalSize: Mock<() => number>;
  readonly getVirtualItems: Mock<
    TableViewTypes.TableRowVirtualizer["getVirtualItems"]
  >;
  readonly renderVersion: Mock<() => number>;
  readonly scrollToIndex: Mock<
    TableViewTypes.TableRowVirtualizer["scrollToIndex"]
  >;
  readonly scrollToOffset: Mock<
    TableViewTypes.TableRowVirtualizer["scrollToOffset"]
  >;
}

interface TableCursorStub extends TableViewTypes.TableCursor {
  readonly cancelPendingFocus: Mock<() => void>;
  readonly registerRowElement: Mock<
    TableViewTypes.TableCursor["registerRowElement"]
  >;
  readonly rowVirtualizer: RowVirtualizerStub;
  readonly setActiveNoteId: Mock<TableViewTypes.TableCursor["setActiveNoteId"]>;
}

interface TransferStub {
  readonly dropEffect: string;
  effectAllowed: string;
  readonly files: LockedFileList;
  readonly getData: (format: string) => string;
  readonly setData: Mock<(format: string, data: string) => void>;
  readonly setDragImage: Mock<
    (image: LockedElement, xOffset: number, yOffset: number) => void
  >;
  readonly types: readonly string[];
}

// DOM APIs supply typed null values for absent references without null literals.
const { makeNote } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  NOTE_ID = 5,
  OTHER_NOTE_ID = 9,
  ESCAPE_RESUME_NOTE_ID = 7,
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  DEFAULT_DRAG_CLIENT_Y = 70,
  readFocusRelatedTarget =
    function readFocusRelatedTarget(): EventTarget | null {
      const event = new FocusEvent("blur");
      return event.relatedTarget;
    },
  NO_ACTIONS_HANDLE = document.implementation.createHTMLDocument().defaultView,
  NO_DATA_TRANSFER = document.querySelector<Element & LockedDataTransfer>(
    ".missing-drag-transfer",
  ),
  NO_ELEMENT = document.querySelector<HTMLElement>(".missing-element"),
  NO_RELATED_TARGET = readFocusRelatedTarget(),
  NO_SCROLL = document.querySelector<HTMLDivElement>(".missing-scroll"),
  isModifierPressed = function isModifierPressed(): boolean {
    return false;
  },
  makeRectGetter = function makeRectGetter(rect: RectStub): () => DOMRect {
    return function getBoundingClientRect(): DOMRect {
      return {
        bottom: rect.bottom,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        toJSON: (): Record<string, never> => ({}),
        top: rect.top,
        width: rect.width,
        x: rect.x,
        y: rect.y,
      };
    };
  },
  constantAccessor = function constantAccessor<Value>(
    value: Value,
  ): () => Value {
    return function readValue(): Value {
      return value;
    };
  },
  requireDefined = function requireDefined<Value>(
    value: Value | undefined,
    message: string,
  ): Value {
    if (value === undefined) {
      throw new TypeError(message);
    }
    return value;
  },
  makeEmptyFileList = function makeEmptyFileList(): LockedFileList {
    const input = document.createElement("input");
    input.type = "file";
    if (!input.files) {
      throw new TypeError("Expected an empty FileList");
    }
    return input.files;
  },
  makeTransfer = function makeTransfer(): TransferStub {
    return {
      dropEffect: "",
      effectAllowed: "",
      files: makeEmptyFileList(),
      getData: vi.fn<(format: string) => string>(),
      setData: vi.fn<(format: string, data: string) => void>(),
      setDragImage:
        vi.fn<
          (image: LockedElement, xOffset: number, yOffset: number) => void
        >(),
      types: [],
    };
  },
  makeFocusEvent = function makeFocusEvent(
    currentTarget: LockedHTMLElement,
    relatedTarget: LockedEventTarget | null,
  ): TestFocusEvent {
    return {
      bubbles: false,
      cancelable: false,
      currentTarget,
      defaultPrevented: false,
      eventPhase: 0,
      preventDefault: vi.fn<() => void>(),
      relatedTarget,
      stopPropagation: vi.fn<() => void>(),
      target: currentTarget,
      timeStamp: 0,
      type: "focusout",
    };
  },
  makeMouseEvent = function makeMouseEvent(
    target: LockedEventTarget | null,
    currentTarget: LockedEventTarget | null,
  ): TestMouseEvent {
    return {
      altKey: false,
      bubbles: false,
      button: 0,
      buttons: 0,
      cancelable: false,
      clientX: 0,
      clientY: 0,
      ctrlKey: false,
      currentTarget,
      defaultPrevented: false,
      eventPhase: 0,
      metaKey: false,
      preventDefault: vi.fn<() => void>(),
      relatedTarget: NO_RELATED_TARGET,
      shiftKey: false,
      stopPropagation: vi.fn<() => void>(),
      target,
      timeStamp: 0,
      type: "click",
    };
  },
  makeKeyboardEvent = function makeKeyboardEvent(
    key: string,
    target: LockedEventTarget | null,
    currentTarget: LockedEventTarget | null,
  ): TestKeyboardEvent {
    return {
      altKey: false,
      bubbles: false,
      cancelable: false,
      code: "",
      ctrlKey: false,
      currentTarget,
      defaultPrevented: false,
      eventPhase: 0,
      getModifierState: isModifierPressed,
      key,
      metaKey: false,
      preventDefault: vi.fn<() => void>(),
      repeat: false,
      shiftKey: false,
      stopPropagation: vi.fn<() => void>(),
      target,
      timeStamp: 0,
      type: "keydown",
    };
  },
  makeDragEvent = function makeDragEvent(
    defaultCurrentTarget: LockedEventTarget,
    overrides: Readonly<DragEventOverrides> = {},
  ): TestDragEvent {
    return {
      altKey: false,
      bubbles: false,
      button: 0,
      buttons: 0,
      cancelable: false,
      clientX: 0,
      clientY: overrides.clientY ?? DEFAULT_DRAG_CLIENT_Y,
      ctrlKey: false,
      currentTarget: overrides.currentTarget ?? defaultCurrentTarget,
      dataTransfer: overrides.dataTransfer ?? NO_DATA_TRANSFER,
      defaultPrevented: overrides.defaultPrevented ?? false,
      eventPhase: 0,
      metaKey: false,
      preventDefault: vi.fn<() => void>(),
      relatedTarget: overrides.relatedTarget ?? NO_RELATED_TARGET,
      shiftKey: false,
      stopPropagation: vi.fn<() => void>(),
      target: overrides.currentTarget ?? defaultCurrentTarget,
      timeStamp: 0,
      type: "drag",
    };
  },
  evaluateNoteUpdater = function evaluateNoteUpdater(
    updater: ActiveNoteUpdater | undefined,
    current: number | undefined,
  ): number | undefined {
    if (updater === undefined) {
      throw new TypeError("Expected a note id updater");
    }
    if (typeof updater === "function") {
      return updater(current);
    }
    return updater;
  },
  makeCursorStub = function makeCursorStub(): TableCursorStub {
    return {
      activeNoteId: vi.fn<() => number | undefined>(),
      bottomSpacerHeight: vi.fn<() => number>(),
      cancelPendingFocus: vi.fn<() => void>(),
      clearRowCursor: vi.fn<() => void>(),
      ensureRowVisible: vi.fn<(element: LockedHTMLElement) => void>(),
      focusFirstRow: vi.fn<() => void>(),
      focusLastRow: vi.fn<() => void>(),
      focusRowByNoteId: vi.fn<(id: number | undefined) => void>(),
      focusedRowIdRef: { current: undefined as number | undefined },
      lastActiveNoteIdRef: { current: undefined as number | undefined },
      markActiveNote: vi.fn<(noteId: number) => void>(),
      moveRowFocus:
        vi.fn<(delta: number, options?: unknown) => number | undefined>(),
      pageRows:
        vi.fn<(delta: number, options?: unknown) => number | undefined>(),
      pinRowToTop: vi.fn<(element: LockedHTMLElement) => void>(),
      registerRowElement:
        vi.fn<
          (
            noteId: number,
            element: LockedHTMLElement | null | undefined,
          ) => void
        >(),
      requestFocus:
        vi.fn<(noteId: number | undefined, options?: unknown) => void>(),
      revealRow: vi.fn<(noteId: number) => void>(),
      rowElementMapRef: { current: new Map<number, LockedHTMLElement>() },
      rowVirtualizer: {
        getTotalSize: vi.fn<() => number>(),
        getVirtualItems:
          vi.fn<TableViewTypes.TableRowVirtualizer["getVirtualItems"]>(),
        options: {
          count: 0,
          estimateSize: vi.fn<(index: number) => number>(),
          getScrollElement: vi.fn<() => HTMLDivElement | null>(),
        },
        renderVersion: vi.fn<() => number>(),
        scrollToIndex:
          vi.fn<TableViewTypes.TableRowVirtualizer["scrollToIndex"]>(),
        scrollToOffset: vi.fn<(offset: number) => void>(),
      },
      scrollRef: { current: NO_SCROLL },
      setActiveNoteId: vi.fn<TableViewTypes.TableCursor["setActiveNoteId"]>(),
      topSpacerHeight: vi.fn<() => number>(),
      virtualRows:
        vi.fn<
          () => readonly ReturnType<
            TableViewTypes.TableCursor["virtualRows"]
          >[number][]
        >(),
    };
  },
  renderRowHandlerHook = function renderRowHandlerHook(
    options: Readonly<Parameters<typeof useTableRowHandlers>[0]>,
  ): ReturnType<typeof useTableRowHandlers> {
    const state: { result?: ReturnType<typeof useTableRowHandlers> } = {},
      Probe = function Probe(): JSX.Element {
        state.result = useTableRowHandlers(options);
        return <div>handlers</div>;
      };
    render(() => <Probe />);
    return requireDefined(state.result, "Expected row handlers result");
  },
  renderDragHook = function renderDragHook(
    options: Readonly<Parameters<typeof useTableRowsDrag>[0]>,
  ): Readonly<{
    readonly dragHandlers: ReturnType<typeof useTableRowsDrag>["dragHandlers"];
    readonly draggedNoteId: ReturnType<
      typeof useTableRowsDrag
    >["draggedNoteId"];
    readonly dropTarget: ReturnType<typeof useTableRowsDrag>["dropTarget"];
    readonly rendered: ReturnType<typeof render>;
  }> {
    const state: { result?: ReturnType<typeof useTableRowsDrag> } = {},
      Probe = function Probe(): JSX.Element {
        state.result = useTableRowsDrag(options);
        return <div>drag</div>;
      },
      rendered = render(() => <Probe />),
      result = requireDefined(state.result, "Expected table rows drag result");
    return {
      dragHandlers: result.dragHandlers,
      draggedNoteId: result.draggedNoteId,
      dropTarget: result.dropTarget,
      rendered,
    };
  };

describe("table interaction hooks", () => {
  test("focus glue syncs select-all, scroll resets, deferred focus and slideshow restore", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const frames: FrameRequestCallback[] = [],
      request = vi
        .spyOn(globalThis, "requestAnimationFrame")
        .mockImplementation((callback) => {
          frames.push(callback);
          return frames.length;
        }),
      cancel = vi.spyOn(globalThis, "cancelAnimationFrame"),
      cursor = makeCursorStub(),
      [allVisibleSelected, setAllVisible] = createSignal(false),
      someVisibleSelected = constantAccessor(true),
      [orderKey, setOrderKey] = createSignal("one"),
      [scrollResetKey, setScrollResetKey] = createSignal("one"),
      [loading, setLoading] = createSignal(false),
      [orderedNotes, setOrderedNotes] = createSignal([
        makeNote({ id: 1 }),
        makeNote({ id: 2 }),
      ]),
      [slideshowActive, setSlideshowActive] = createSignal(true),
      [editorOverlayOpen, setEditorOverlayOpen] = createSignal(false),
      [pendingHighlightNoteIds, setPendingHighlightNoteIds] = createSignal<
        readonly number[] | undefined
      >(),
      selectAll = document.createElement("input"),
      tableAnchor = document.createElement("div"),
      scroller = document.createElement("div"),
      tableScrollReference: LockedReferenceObject<LockedHTMLDivElement | null> =
        { current: scroller },
      bulk = document.createElement("div"),
      sidebar = document.createElement("div"),
      row = document.createElement("tr"),
      outside = document.createElement("button"),
      references = {
        deferredAnchorFocusRef: { current: false },
        deferredRowFocusNoteIdRef: { current: undefined as number | undefined },
        editorCloseFocusRef: {
          current: undefined as
            | { readonly noteId: number | undefined }
            | undefined,
        },
        escapeResumeNoteIdRef: { current: undefined as number | undefined },
        focusRestoreNoteIdRef: { current: undefined as number | undefined },
        lastRowFocusNoteIdRef: { current: undefined as number | undefined },
        pendingSlideshowLandingRef: {
          current: undefined as
            | {
                readonly landingId: number | undefined;
                readonly removedId: number;
              }
            | undefined,
        },
        selectAllRef: { current: selectAll },
        selectionTabArmedRef: { current: true },
        tableFocusAnchorRef: { current: tableAnchor },
        tableScrollRef: tableScrollReference,
      },
      clearPendingHighlightNoteIds = vi.fn<() => void>(() => {
        setPendingHighlightNoteIds(undefined);
      }),
      clearRowCursor = vi.fn<() => void>(),
      focusTableAnchor = vi.fn<() => void>(),
      focusRowByNoteId =
        vi.fn<
          (
            id: number | undefined,
            request?: { readonly pinToTop?: boolean },
          ) => void
        >(),
      resetColumnScroll = vi.fn<() => void>(),
      Probe = function Probe(): JSX.Element {
        useTableFocusGlue({
          allVisibleSelected,
          clearPendingHighlightNoteIds,
          clearRowCursor,
          cursor,
          ...references,
          editorOverlayOpen,
          focusRowByNoteId,
          focusTableAnchor,
          loading,
          orderKey,
          orderedNotes,
          pendingHighlightNoteIds,
          resetColumnScroll,
          scrollResetKey,
          slideshowActive,
          someVisibleSelected,
          tableScrollRef: references.tableScrollRef,
        });
        return <div>focus</div>;
      },
      rendered = render(() => <Probe />);
    flushStagedWrites();

    expect(selectAll.indeterminate).toBe(true);

    setAllVisible(true);
    flushStagedWrites();

    expect(selectAll.indeterminate).toBe(false);

    // Order key updates clear state and reset.
    references.deferredRowFocusNoteIdRef.current = 1;
    references.deferredAnchorFocusRef.current = true;
    references.lastRowFocusNoteIdRef.current = 1;
    references.pendingSlideshowLandingRef.current = {
      landingId: 2,
      removedId: 9,
    };
    references.editorCloseFocusRef.current = { noteId: 2 };
    setOrderKey("two");
    flushStagedWrites();

    expect(cursor.cancelPendingFocus).toHaveBeenCalled();
    expect(cursor.rowVirtualizer.scrollToOffset).toHaveBeenCalledWith(0);
    expect(clearRowCursor).toHaveBeenCalled();
    expect(references.deferredRowFocusNoteIdRef.current).toBeUndefined();
    expect(references.deferredAnchorFocusRef.current).toBe(false);
    expect(references.lastRowFocusNoteIdRef.current).toBeUndefined();
    expect(references.pendingSlideshowLandingRef.current).toBeUndefined();
    expect(references.editorCloseFocusRef.current).toBeUndefined();

    // Scroll reset while loading skips; after loading resets.
    scroller.scrollTop = 99;
    cursor.rowVirtualizer.scrollToOffset.mockClear();
    resetColumnScroll.mockClear();
    setLoading(true);
    flushStagedWrites();
    setScrollResetKey("two");
    flushStagedWrites();

    expect(resetColumnScroll).not.toHaveBeenCalled();

    setLoading(false);
    flushStagedWrites();

    expect(resetColumnScroll).toHaveBeenCalled();
    expect(scroller.scrollTop).toBe(0);
    expect(cursor.rowVirtualizer.scrollToOffset).toHaveBeenCalledWith(0);

    // Deferred row focus existing note.
    references.deferredRowFocusNoteIdRef.current = 2;
    setOrderedNotes([makeNote({ id: 2 })]);
    flushStagedWrites();

    expect(focusRowByNoteId).toHaveBeenCalledWith(2);
    expect(references.deferredRowFocusNoteIdRef.current).toBeUndefined();

    // Deferred row focus missing note with remaining notes does nothing.
    references.deferredRowFocusNoteIdRef.current = OTHER_NOTE_ID;
    setOrderedNotes([makeNote({ id: 2 }), makeNote({ id: 3 })]);
    flushStagedWrites();

    expect(references.deferredRowFocusNoteIdRef.current).toBeUndefined();

    // Deferred row focus missing note on empty list focuses anchor.
    references.deferredRowFocusNoteIdRef.current = OTHER_NOTE_ID;
    setOrderedNotes([]);
    flushStagedWrites();

    expect(focusTableAnchor).toHaveBeenCalledTimes(1);

    // Deferred anchor focus when list loads non-empty.
    references.deferredAnchorFocusRef.current = true;
    setOrderedNotes([makeNote({ id: 2 })]);
    flushStagedWrites();

    expect(focusTableAnchor).toHaveBeenCalledTimes(2);

    // Loading state skips focus handling.
    references.deferredAnchorFocusRef.current = true;
    setLoading(true);
    flushStagedWrites();
    setOrderedNotes([makeNote({ id: 4 })]);
    flushStagedWrites();

    expect(references.deferredAnchorFocusRef.current).toBe(true);

    setLoading(false);
    flushStagedWrites();
    // Slideshow off focuses last active note.
    setOrderedNotes([makeNote({ id: 2 })]);
    flushStagedWrites();
    cursor.lastActiveNoteIdRef.current = 2;
    focusRowByNoteId.mockClear();
    setSlideshowActive(false);
    flushStagedWrites();

    expect(request).toHaveBeenCalledTimes(1);
    expect(focusRowByNoteId).not.toHaveBeenCalled();

    frames.at(-1)?.(0);

    expect(focusRowByNoteId).toHaveBeenCalledWith(2);

    // Toggling slideshow off while already off no op; cancel path via re-enable.
    setSlideshowActive(false);
    flushStagedWrites();
    setSlideshowActive(true);
    flushStagedWrites();
    setSlideshowActive(false);
    flushStagedWrites();
    setOrderedNotes([makeNote({ id: 4 })]);
    flushStagedWrites();
    setSlideshowActive(true);
    flushStagedWrites();

    expect(cancel).toHaveBeenCalled();

    cursor.lastActiveNoteIdRef.current = OTHER_NOTE_ID;
    focusRowByNoteId.mockClear();
    setSlideshowActive(false);
    flushStagedWrites();

    expect(focusRowByNoteId).not.toHaveBeenCalled();

    // Closing the editor hands focus back to the recorded row or anchor.
    setOrderedNotes([makeNote({ id: 2 }), makeNote({ id: FOURTH_NOTE_ID })]);
    flushStagedWrites();
    setEditorOverlayOpen(true);
    flushStagedWrites();
    references.editorCloseFocusRef.current = { noteId: FOURTH_NOTE_ID };
    focusRowByNoteId.mockClear();
    setEditorOverlayOpen(false);
    flushStagedWrites();

    expect(focusRowByNoteId).toHaveBeenCalledWith(FOURTH_NOTE_ID);
    expect(references.editorCloseFocusRef.current).toBeUndefined();

    focusTableAnchor.mockClear();
    setEditorOverlayOpen(true);
    flushStagedWrites();
    references.editorCloseFocusRef.current = { noteId: undefined };
    setEditorOverlayOpen(false);
    flushStagedWrites();

    expect(focusTableAnchor).toHaveBeenCalledTimes(1);
    expect(references.editorCloseFocusRef.current).toBeUndefined();

    // Pending handoff highlights focus the first present row pinned to top.
    focusRowByNoteId.mockClear();
    clearPendingHighlightNoteIds.mockClear();
    setPendingHighlightNoteIds([THIRD_NOTE_ID, OTHER_NOTE_ID]);
    setOrderedNotes([makeNote({ id: 2 }), makeNote({ id: THIRD_NOTE_ID })]);
    flushStagedWrites();
    frames.at(-1)?.(0);
    flushStagedWrites();

    expect(focusRowByNoteId).toHaveBeenCalledWith(THIRD_NOTE_ID, {
      pinToTop: true,
    });
    expect(clearPendingHighlightNoteIds).toHaveBeenCalled();

    // A handoff whose ids are all absent clears without scheduling focus.
    let frameCount = 0;
    frameCount = frames.length;
    clearPendingHighlightNoteIds.mockClear();
    setPendingHighlightNoteIds([OTHER_NOTE_ID]);
    flushStagedWrites();

    expect(clearPendingHighlightNoteIds).toHaveBeenCalled();
    expect(frames).toHaveLength(frameCount);

    // Focusin handling.
    bulk.setAttribute("class", "table-bulk-bar");
    sidebar.id = "app-sidebar";
    row.setAttribute("class", "table-row-link");
    document.body.append(bulk, sidebar, row, outside);
    clearRowCursor.mockClear();
    outside.focus();

    expect(clearRowCursor).toHaveBeenCalledTimes(1);
    expect(references.selectionTabArmedRef.current).toBe(false);

    clearRowCursor.mockClear();
    bulk.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    sidebar.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    row.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));

    expect(clearRowCursor).not.toHaveBeenCalled();

    outside.blur();
    // Focus anchor clears escapeResume only when target not anchor.
    references.escapeResumeNoteIdRef.current = ESCAPE_RESUME_NOTE_ID;
    tableAnchor.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));

    expect(references.escapeResumeNoteIdRef.current).toBe(
      ESCAPE_RESUME_NOTE_ID,
    );

    clearRowCursor.mockClear();
    // Non-element target ignored.
    document.dispatchEvent(new FocusEvent("focusin", { bubbles: false }));
    // Table scrollRef null branch.
    setScrollResetKey("three");
    references.tableScrollRef.current = NO_SCROLL;
    flushStagedWrites();
    rendered.unmount();
    bulk.remove();
    sidebar.remove();
    row.remove();
    outside.remove();
    request.mockRestore();
    cancel.mockRestore();
    vi.useRealTimers();
  });

  test("row handlers focus, activate, blur, click, keyboard and menu callbacks", () => {
    expect.hasAssertions();

    const cursor = makeCursorStub(),
      rowMap = new Map<number, LockedHTMLElement>(),
      focusedRowIdReference = { current: undefined as number | undefined },
      lastRowFocusNoteIdReference = {
        current: undefined as number | undefined,
      },
      mouseFocusSuppressReference = { current: false },
      callbacks = {
        applyTagFilter:
          vi.fn<
            (tag: string, options?: { readonly replace?: boolean }) => void
          >(),
        copyNote: vi.fn<(note: unknown) => void>(),
        deleteNote: vi
          .fn<(id: number) => Promise<boolean>>()
          .mockResolvedValue(true),
        editNote: vi.fn<(id: number) => void>(),
        hideThumbPreview: vi.fn<(id: number) => void>(),
        insertNoteAfter: vi.fn<(id: number) => void>(),
        moveNote: vi.fn<(id: number) => void>(),
        openNote: vi.fn<(id: number) => void>(),
        reorderNote: vi.fn<(id: number, direction: number) => void>(),
        showThumbPreview: vi.fn<(id: number) => void>(),
        toggleNote: vi.fn<(id: number) => void>(),
      },
      thumbPreviewElementMapReference: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      > = { current: new Map<number, LockedHTMLElement>() },
      { rowActionsMenuMapRef, rowHandlers } = renderRowHandlerHook({
        ...callbacks,
        cursor,
        focusedRowIdRef: focusedRowIdReference,
        lastRowFocusNoteIdRef: lastRowFocusNoteIdReference,
        mouseFocusSuppressRef: mouseFocusSuppressReference,
        thumbPreviewElementMapRef: thumbPreviewElementMapReference,
      }),
      { rowHandlers: previewlessHandlers } = renderRowHandlerHook({
        ...callbacks,
        cursor,
        focusedRowIdRef: focusedRowIdReference,
        lastRowFocusNoteIdRef: lastRowFocusNoteIdReference,
        mouseFocusSuppressRef: mouseFocusSuppressReference,
      }),
      note = makeNote({
        denomination: "One",
        id: NOTE_ID,
        url: "https://example.com",
      }),
      row = document.createElement("tr"),
      child = document.createElement("button"),
      bulk = document.createElement("div"),
      button = document.createElement("button"),
      checkbox = document.createElement("input"),
      anchor = document.createElement("a"),
      menu = document.createElement("button"),
      other = document.createElement("span"),
      thumbElement = document.createElement("span"),
      newerThumbElement = document.createElement("span");
    rowHandlers.onActionsRef(NOTE_ID, { open: vi.fn<() => void>() });

    expect(rowActionsMenuMapRef.current.has(NOTE_ID)).toBe(true);

    rowHandlers.onActionsRef(NOTE_ID, NO_ACTIONS_HANDLE);

    expect(rowActionsMenuMapRef.current.has(NOTE_ID)).toBe(false);

    rowHandlers.onApplyTagFilter("silver", { replace: false });

    expect(callbacks.applyTagFilter).toHaveBeenCalledWith("silver", {
      replace: false,
    });

    rowHandlers.onCopyNote(note);

    expect(callbacks.copyNote).toHaveBeenCalledWith(note);

    rowHandlers.onDeleteNote(NOTE_ID);

    expect(callbacks.deleteNote).toHaveBeenCalledWith(NOTE_ID);

    rowHandlers.onEditNote(NOTE_ID);
    rowHandlers.onInsertNoteAfter(NOTE_ID);
    rowHandlers.onMoveNote(NOTE_ID);
    rowHandlers.onOpenNote(NOTE_ID);
    rowHandlers.onReorderNote(NOTE_ID, 1);

    expect(callbacks.editNote).toHaveBeenCalledWith(NOTE_ID);
    expect(callbacks.insertNoteAfter).toHaveBeenCalledWith(NOTE_ID);
    expect(callbacks.moveNote).toHaveBeenCalledWith(NOTE_ID);
    expect(callbacks.openNote).toHaveBeenCalledWith(NOTE_ID);
    expect(callbacks.reorderNote).toHaveBeenCalledWith(NOTE_ID, 1);

    rowHandlers.onRowElement(NOTE_ID, NO_ELEMENT);

    expect(cursor.registerRowElement).toHaveBeenCalledWith(NOTE_ID, NO_ELEMENT);

    rowMap.set(NOTE_ID, row);
    Reflect.set(cursor.rowElementMapRef, "current", rowMap);
    rowHandlers.onRowElementRelease(NOTE_ID, row);

    expect(cursor.registerRowElement).toHaveBeenLastCalledWith(NOTE_ID);

    cursor.registerRowElement.mockClear();
    rowMap.set(NOTE_ID, thumbElement);
    rowHandlers.onRowElementRelease(NOTE_ID, row);

    expect(cursor.registerRowElement).not.toHaveBeenCalled();

    // Focus without suppression marks active; suppressed focus skips cursor.
    rowHandlers.onRowFocus(note);

    expect(focusedRowIdReference.current).toBe(NOTE_ID);
    expect(lastRowFocusNoteIdReference.current).toBe(NOTE_ID);
    expect(cursor.setActiveNoteId).toHaveBeenCalledWith(NOTE_ID);

    cursor.setActiveNoteId.mockClear();
    mouseFocusSuppressReference.current = true;
    rowHandlers.onRowFocus(note);

    expect(cursor.setActiveNoteId).not.toHaveBeenCalled();
    expect(mouseFocusSuppressReference.current).toBe(false);

    // Blur variants.
    row.append(child);
    bulk.setAttribute("class", "table-bulk-bar");
    document.body.append(row, bulk);
    rowHandlers.onRowBlur(note, makeFocusEvent(row, NO_RELATED_TARGET));

    expect(focusedRowIdReference.current).toBeUndefined();
    expect(cursor.setActiveNoteId).toHaveBeenCalled();

    cursor.setActiveNoteId.mockClear();
    focusedRowIdReference.current = NOTE_ID;
    rowHandlers.onRowBlur(note, makeFocusEvent(row, child));

    expect(focusedRowIdReference.current).toBe(NOTE_ID);

    rowHandlers.onRowBlur(note, makeFocusEvent(row, bulk));

    expect(focusedRowIdReference.current).toBe(NOTE_ID);

    // Blur updater where current id differs.
    rowHandlers.onRowBlur(
      note,
      makeFocusEvent(document.createElement("tr"), child),
    );

    expect(
      evaluateNoteUpdater(
        cursor.setActiveNoteId.mock.calls.at(-1)?.[0],
        OTHER_NOTE_ID,
      ),
    ).toBe(OTHER_NOTE_ID);
    expect(
      evaluateNoteUpdater(
        cursor.setActiveNoteId.mock.calls.at(-1)?.[0],
        NOTE_ID,
      ),
    ).toBeUndefined();
    expect(focusedRowIdReference.current).toBeUndefined();

    // Click on interactive child ignored; otherwise opens.
    row.append(button);
    rowHandlers.onRowClick(note, makeMouseEvent(button, row));

    expect(callbacks.openNote).toHaveBeenCalledTimes(1);

    callbacks.openNote.mockClear();
    rowHandlers.onRowClick(note, makeMouseEvent(row, row));

    expect(callbacks.openNote).toHaveBeenCalledWith(NOTE_ID);

    rowHandlers.onRowClick(note, makeMouseEvent(document, row));

    expect(callbacks.openNote).toHaveBeenCalledTimes(2);

    // Keydown space variants.
    rowHandlers.onRowKeyDown(note, makeKeyboardEvent(" ", row, row));

    expect(callbacks.toggleNote).toHaveBeenCalledWith(NOTE_ID);

    callbacks.toggleNote.mockClear();
    checkbox.type = "checkbox";
    row.append(checkbox);
    rowHandlers.onRowKeyDown(note, makeKeyboardEvent(" ", checkbox, row));

    expect(callbacks.toggleNote).not.toHaveBeenCalled();

    row.append(anchor);
    rowHandlers.onRowKeyDown(note, makeKeyboardEvent(" ", anchor, row));

    expect(callbacks.toggleNote).toHaveBeenCalledWith(NOTE_ID);

    callbacks.toggleNote.mockClear();
    menu.setAttribute("aria-haspopup", "menu");
    row.append(menu);
    rowHandlers.onRowKeyDown(note, makeKeyboardEvent(" ", menu, row));

    expect(callbacks.toggleNote).toHaveBeenCalledWith(NOTE_ID);

    row.append(other);
    rowHandlers.onRowKeyDown(note, makeKeyboardEvent(" ", other, row));

    expect(callbacks.toggleNote).toHaveBeenCalledTimes(1);

    // Enter only on row target.
    callbacks.openNote.mockClear();
    rowHandlers.onRowKeyDown(note, makeKeyboardEvent("Enter", child, row));

    expect(callbacks.openNote).not.toHaveBeenCalled();

    rowHandlers.onRowKeyDown(note, makeKeyboardEvent("x", row, row));
    rowHandlers.onRowKeyDown(note, makeKeyboardEvent("Enter", row, row));

    expect(callbacks.openNote).toHaveBeenCalledWith(NOTE_ID);

    // Mouse down/up and thumb preview handlers.
    rowHandlers.onRowMouseDown();

    expect(mouseFocusSuppressReference.current).toBe(true);

    rowHandlers.onRowMouseUp();

    expect(mouseFocusSuppressReference.current).toBe(false);

    rowHandlers.onThumbElement(NOTE_ID, thumbElement);

    expect(thumbPreviewElementMapReference.current.get(NOTE_ID)).toBe(
      thumbElement,
    );

    rowHandlers.onThumbEnter(NOTE_ID);

    expect(callbacks.showThumbPreview).toHaveBeenCalledWith(NOTE_ID);

    rowHandlers.onThumbLeave(NOTE_ID);

    expect(callbacks.hideThumbPreview).toHaveBeenCalledWith(NOTE_ID);

    rowHandlers.onThumbElement(NOTE_ID, NO_ELEMENT);

    expect(thumbPreviewElementMapReference.current.has(NOTE_ID)).toBe(false);

    rowHandlers.onThumbElement(NOTE_ID, thumbElement);
    rowHandlers.onThumbElement(NOTE_ID, newerThumbElement);
    rowHandlers.onThumbElementRelease(NOTE_ID, thumbElement);

    expect(thumbPreviewElementMapReference.current.get(NOTE_ID)).toBe(
      newerThumbElement,
    );

    rowHandlers.onThumbElementRelease(NOTE_ID, newerThumbElement);

    expect(thumbPreviewElementMapReference.current.has(NOTE_ID)).toBe(false);

    rowHandlers.onToggleSelection(NOTE_ID);

    expect(callbacks.toggleNote).toHaveBeenCalledWith(NOTE_ID);

    previewlessHandlers.onThumbElement(NOTE_ID, thumbElement);
    previewlessHandlers.onThumbElement(NOTE_ID, NO_ELEMENT);
    previewlessHandlers.onThumbElementRelease(NOTE_ID, thumbElement);
    row.remove();
    bulk.remove();
  });

  test("rows drag manages preview, drop placement and body/row drop handlers", () => {
    expect.hasAssertions();

    const [canReorder, setCanReorder] = createSignal(true),
      dragStateReference = {
        current: {
          draggedNoteId: undefined as number | undefined,
          dropTarget: undefined as
            | { noteId: number; placement: "after" | "before" }
            | undefined,
        },
      },
      onReorder =
        vi.fn<
          (id: number | undefined, target: number, placement: string) => void
        >(),
      rowElements = new Map<number, HTMLTableRowElement>(),
      rowElementFor = function rowElementFor(
        id: number,
      ): HTMLTableRowElement | undefined {
        return rowElements.get(id);
      },
      row = document.createElement("tr"),
      table = document.createElement("table"),
      colgroup = document.createElement("colgroup"),
      cell = document.createElement("td"),
      otherRow = document.createElement("tr"),
      { dragHandlers, draggedNoteId, dropTarget, rendered } = renderDragHook({
        canReorder,
        dragStateRef: dragStateReference,
        onReorder,
        rowElementFor,
      }),
      note1 = makeNote({ id: 1 }),
      note2 = makeNote({ id: 2 }),
      body = document.createElement("tbody"),
      transfer = makeTransfer(),
      startNoTransfer = makeDragEvent(row),
      start = makeDragEvent(row, { dataTransfer: transfer }),
      overTop = makeDragEvent(row, { clientY: 105 }),
      bodyOver = makeDragEvent(row);
    table.append(colgroup);
    row.append(cell);
    table.append(row);
    document.body.append(table);
    row.getBoundingClientRect = makeRectGetter({
      bottom: 100,
      height: 40,
      left: 0,
      right: 200,
      top: 60,
      width: 200,
      x: 0,
      y: 60,
    });
    rowElements.set(1, row);
    otherRow.getBoundingClientRect = makeRectGetter({
      bottom: 140,
      height: 40,
      left: 0,
      right: 200,
      top: 100,
      width: 200,
      x: 0,
      y: 100,
    });
    rowElements.set(2, otherRow);

    expect(draggedNoteId()).toBeUndefined();
    expect(dropTarget()).toBeUndefined();

    // Drag start without transfer stops propagation and returns.
    dragHandlers.row.onDragStart(note1, startNoTransfer);

    expect(startNoTransfer.stopPropagation).toHaveBeenCalled();
    expect(draggedNoteId()).toBeUndefined();

    // Drag start with transfer builds preview and sets state.
    dragHandlers.row.onDragStart(note1, start);
    flushStagedWrites();

    expect(transfer.setData).toHaveBeenCalledWith("text/plain", "1");
    expect(transfer.setDragImage).toHaveBeenCalled();
    expect(document.querySelector(".table-drag-preview")).not.toBeNull();
    expect(draggedNoteId()).toBe(1);
    expect(dropTarget()).toStrictEqual({ noteId: 1, placement: "before" });

    // Drag start with missing row skips preview.
    rowElements.delete(2);
    dragHandlers.row.onDragStart(
      note2,
      makeDragEvent(row, { dataTransfer: makeTransfer() }),
    );
    rowElements.set(2, otherRow);
    // Row drag over ignores when not allowed or no dragged id or missing row.
    setCanReorder(false);
    flushStagedWrites();
    dragHandlers.row.onRowDragOver(note2, makeDragEvent(row));
    setCanReorder(true);
    flushStagedWrites();
    dragStateReference.current = {
      draggedNoteId: undefined,
      dropTarget: undefined,
    };
    dragHandlers.row.onRowDragOver(note2, makeDragEvent(row));
    dragStateReference.current = { draggedNoteId: 1, dropTarget: undefined };
    rowElements.delete(2);
    dragHandlers.row.onRowDragOver(note2, makeDragEvent(row));
    rowElements.set(2, otherRow);
    // Before and after placements.
    dragHandlers.row.onRowDragOver(note2, overTop);
    flushStagedWrites();

    expect(overTop.preventDefault).toHaveBeenCalled();
    expect(dropTarget()).toStrictEqual({ noteId: 2, placement: "before" });

    // Same target no-op.
    dragHandlers.row.onRowDragOver(note2, makeDragEvent(row, { clientY: 105 }));
    dragHandlers.row.onRowDragOver(note2, makeDragEvent(row, { clientY: 130 }));
    flushStagedWrites();

    expect(dropTarget()).toStrictEqual({ noteId: 2, placement: "after" });

    // Drag leave keeps when related target still in body or target not dropTarget.
    body.append(row);
    // Move row into body for closest tbody.
    body.append(row);
    dragHandlers.row.onRowDragLeave(
      note1,
      makeDragEvent(row, { currentTarget: document }),
    );
    dragHandlers.row.onRowDragLeave(
      note2,
      makeDragEvent(row, { relatedTarget: cell }),
    );

    expect(dropTarget()).toBeDefined();

    dragHandlers.row.onRowDragLeave(
      note2,
      makeDragEvent(row, { relatedTarget: NO_RELATED_TARGET }),
    );
    flushStagedWrites();

    expect(dropTarget()).toBeUndefined();

    dragHandlers.row.onRowDragLeave(
      note1,
      makeDragEvent(row, { relatedTarget: NO_RELATED_TARGET }),
    );
    // Row drop with existing drop target.
    dragStateReference.current = {
      draggedNoteId: 1,
      dropTarget: { noteId: 2, placement: "after" },
    };
    dragHandlers.row.onRowDrop(note2, makeDragEvent(row));

    expect(onReorder).toHaveBeenCalledWith(1, 2, "after");

    // Row drop fallback from currentTarget element.
    dragStateReference.current = { draggedNoteId: 1, dropTarget: undefined };
    dragHandlers.row.onRowDrop(note1, makeDragEvent(row, { clientY: 70 }));

    expect(onReorder).toHaveBeenLastCalledWith(1, 1, "before");

    // Row drop fallback with non-element target defaults after.
    dragStateReference.current = { draggedNoteId: 1, dropTarget: undefined };
    dragHandlers.row.onRowDrop(
      note1,
      makeDragEvent(row, { currentTarget: document }),
    );

    expect(onReorder).toHaveBeenLastCalledWith(1, 1, "after");

    // Body drag over guards and accept.
    dragStateReference.current = { draggedNoteId: 1, dropTarget: undefined };
    dragHandlers.body.onDragOver(makeDragEvent(row));
    setCanReorder(false);
    flushStagedWrites();
    dragHandlers.body.onDragOver(makeDragEvent(row));
    dragStateReference.current = {
      draggedNoteId: undefined,
      dropTarget: undefined,
    };
    dragHandlers.body.onDragOver(makeDragEvent(row));
    setCanReorder(true);
    flushStagedWrites();
    dragStateReference.current = { draggedNoteId: 1, dropTarget: undefined };
    dragHandlers.body.onDragOver(bodyOver);

    expect(bodyOver.preventDefault).toHaveBeenCalled();

    // Body drop guards.
    dragHandlers.body.onDrop(makeDragEvent(row, { defaultPrevented: true }));
    dragStateReference.current = {
      draggedNoteId: 1,
      dropTarget: { noteId: 2, placement: "before" },
    };
    setCanReorder(false);
    flushStagedWrites();
    dragHandlers.body.onDrop(makeDragEvent(row));
    setCanReorder(true);
    flushStagedWrites();
    dragStateReference.current = {
      draggedNoteId: undefined,
      dropTarget: { noteId: 2, placement: "before" },
    };
    dragHandlers.body.onDrop(makeDragEvent(row));
    dragStateReference.current = { draggedNoteId: 1, dropTarget: undefined };
    dragHandlers.body.onDrop(makeDragEvent(row));
    dragStateReference.current = {
      draggedNoteId: 1,
      dropTarget: { noteId: 2, placement: "before" },
    };
    dragHandlers.body.onDrop(makeDragEvent(row));

    expect(onReorder).toHaveBeenLastCalledWith(1, 2, "before");

    flushStagedWrites();

    expect(draggedNoteId()).toBeUndefined();

    dragHandlers.row.onDragEnd();
    table.remove();
    rendered.unmount();
  });
});
