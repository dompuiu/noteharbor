/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Shortcut dispatcher tests build the table DOM, refs and cursor stubs then dispatch real keyboard events. */
import { type Mock, describe, expect, test, vi } from "vitest";
import useTableShortcuts, {
  type TableShortcutsOptions,
} from "../src/lib/use-table-shortcuts";
import type { JSX } from "@solidjs/web";
import type { VirtualItem } from "@tanstack/virtual-core";
import { createSignal } from "solid-js";
import fixturesModule from "./support/fixtures";
import noop from "./support/noop";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";

interface KeyEventResult {
  readonly event: KeyboardEvent;
  readonly prevent: Mock;
}

interface KeyModifiers {
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
}

interface MoveRowOptions {
  readonly onAfterFocus?: (id: number) => void;
  readonly onBeforeFirst?: () => void;
}

interface ShortcutsDom {
  readonly anchor: HTMLButtonElement;
  readonly bulkBar: HTMLDivElement;
  readonly bulkFirst: HTMLButtonElement;
  readonly filterInput: HTMLInputElement;
  readonly headerInput: HTMLInputElement;
  readonly row: HTMLTableRowElement;
  readonly rowButton: HTMLButtonElement;
  readonly screen: HTMLElement;
  readonly selectAll: HTMLInputElement;
  readonly shell: HTMLDivElement;
  readonly sidebar: HTMLDivElement;
  readonly textarea: HTMLTextAreaElement;
}

type CursorStub = Omit<
  TableViewTypes.TableCursor,
  "moveRowFocus" | "pageRows"
> & {
  readonly moveRowFocus: Mock<
    (delta: number, options?: MoveRowOptions) => number | undefined
  >;
  readonly pageRows: Mock<
    (delta: number, options?: MoveRowOptions) => number | undefined
  >;
};

type PanStub = Omit<
  TableViewTypes.ColumnPan,
  "panColumnsBy" | "panColumnsToEdge"
> & {
  readonly panColumnsBy: Mock<(delta: number) => boolean>;
  readonly panColumnsToEdge: Mock<(isForward: boolean) => boolean>;
};

type FindStub = Omit<TableViewTypes.TableFindController, "handleShortcut"> & {
  readonly handleShortcut: Mock<(event: unknown) => boolean>;
};

const COLUMN_PAN_STEP = 200,
  EXPECTED_FILTER_CLEAR_CALLS = 3,
  MISSING_NOTE_ID = 99,
  STALE_SELECTION_NOTE_ID = 4,
  THIRD_NOTE_ID = 3,
  { makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  absentNoteId = function absentNoteId(): number | undefined {
    const noteIds = new Map<number, number>();
    return noteIds.get(0);
  },
  makeCursor = function makeCursor(
    activeNote: LockedReferenceObject<number | undefined>,
    rowMap: Map<number, LockedHTMLElement>,
  ): CursorStub {
    return {
      activeNoteId: (): number | undefined => activeNote.current,
      bottomSpacerHeight: (): number => 0,
      cancelPendingFocus: noop,
      clearRowCursor: noop,
      ensureRowVisible: noop,
      focusFirstRow: noop,
      focusLastRow: noop,
      focusRowByNoteId: noop,
      focusedRowIdRef: { current: absentNoteId() },
      lastActiveNoteIdRef: { current: absentNoteId() },
      markActiveNote: noop,
      moveRowFocus:
        vi.fn<
          (delta: number, options?: MoveRowOptions) => number | undefined
        >(),
      pageRows:
        vi.fn<
          (delta: number, options?: MoveRowOptions) => number | undefined
        >(),
      pinRowToTop: noop,
      registerRowElement: noop,
      requestFocus: noop,
      revealRow: noop,
      rowElementMapRef: { current: rowMap },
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
      panColumnsToEdge: vi.fn<(isForward: boolean) => boolean>(() => true),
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
      currentMatchId: (): number | undefined => absentNoteId(),
      handleShortcut: vi.fn<(event: unknown) => boolean>(() => false),
      inputRef: { current: document.createElement("input") },
      isOpen: (): boolean => false,
      marksByNoteId: (): Readonly<
        Map<number, Readonly<Record<string, readonly string[]>>>
      > => new Map(),
      matches: (): readonly ReturnType<typeof makeNote>[] => [],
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
  emptySelection = function emptySelection(): readonly number[] {
    return [];
  },
  reorderHint = function reorderHint(): string | undefined {
    return "Clear filters";
  },
  keyEvent = function keyEvent(
    key: string,
    options: Readonly<KeyModifiers> = {},
  ): KeyEventResult {
    const event = new KeyboardEvent("keydown", {
      altKey: options.altKey ?? false,
      bubbles: true,
      cancelable: true,
      ctrlKey: options.ctrlKey ?? false,
      key,
      metaKey: options.metaKey ?? false,
      shiftKey: options.shiftKey ?? false,
    });
    return { event, prevent: vi.spyOn(event, "preventDefault") };
  },
  dispatch = function dispatch(
    target: EventTarget,
    key: string,
    mods: Readonly<KeyModifiers> = {},
  ): KeyEventResult {
    const result = keyEvent(key, mods);
    target.dispatchEvent(result.event);
    return result;
  },
  createShortcutsDom = function createShortcutsDom(): ShortcutsDom {
    const anchor = document.createElement("button"),
      bulkBar = document.createElement("div"),
      bulkFirst = document.createElement("button"),
      filterInput = document.createElement("input"),
      headerInput = document.createElement("input"),
      menuTrigger = document.createElement("button"),
      row = document.createElement("tr"),
      rowButton = document.createElement("button"),
      screen = document.createElement("section"),
      selectAll = document.createElement("input"),
      shell = document.createElement("div"),
      sidebar = document.createElement("div"),
      table = document.createElement("table"),
      tbody = document.createElement("tbody"),
      textarea = document.createElement("textarea"),
      thead = document.createElement("thead");
    row.setAttribute("class", "table-row-link");
    row.tabIndex = 0;
    rowButton.textContent = "row action";
    selectAll.type = "checkbox";
    headerInput.type = "checkbox";
    bulkBar.setAttribute("class", "table-bulk-bar");
    sidebar.id = "app-sidebar";
    menuTrigger.setAttribute("aria-haspopup", "menu");
    thead.append(headerInput);
    row.append(rowButton, menuTrigger);
    tbody.append(row);
    table.append(thead, tbody);
    shell.append(table, selectAll, anchor);
    screen.append(shell, filterInput, textarea);
    document.body.append(screen, bulkBar, sidebar);
    bulkBar.append(bulkFirst);
    return {
      anchor,
      bulkBar,
      bulkFirst,
      filterInput,
      headerInput,
      row,
      rowButton,
      screen,
      selectAll,
      shell,
      sidebar,
      textarea,
    };
  },
  runBodyBackgroundEscape = async function runBodyBackgroundEscape(
    options: Readonly<TableShortcutsOptions>,
  ): Promise<void> {
    const bodyOptions = {
        ...options,
        cursor: { ...options.cursor, activeNoteId: absentNoteId },
      },
      Probe = function Probe(): JSX.Element {
        useTableShortcuts(bodyOptions);
        return <div />;
      },
      rendered = render(() => <Probe />),
      bodyEsc = keyEvent("Escape");
    flushStagedWrites();
    await resolveStagedWrites();
    options.selectedIdsRef.current = [STALE_SELECTION_NOTE_ID];
    document.body.dispatchEvent(bodyEsc.event);

    expect(options.clearSelection).toHaveBeenCalled();
    expect(options.focusTableAnchor).toHaveBeenCalled();

    rendered.unmount();
  };

describe("table shortcuts hook", () => {
  test("handles selection escape, row cursor escape, tab trapping, header escape, navigation and filters", async () => {
    expect.hasAssertions();

    const {
        anchor,
        bulkBar,
        bulkFirst,
        filterInput,
        headerInput,
        row,
        rowButton,
        screen,
        selectAll,
        shell,
        sidebar,
        textarea,
      } = createShortcutsDom(),
      notes = [makeNote({ id: 1 }), makeNote({ id: 2 }), makeNote({ id: 3 })],
      [orderedNotes, setOrderedNotes] = createSignal(notes),
      [hasActiveFilters, setHasActiveFilters] = createSignal(false),
      [showShortcutsHelp, setShowShortcutsHelpSignal] = createSignal(false),
      [slideshowActive, setSlideshowActive] = createSignal(false),
      [editorOverlayOpen, setEditorOverlayOpen] = createSignal(false),
      [allowCreateNote, setAllowCreateNote] = createSignal(true),
      [canRenameCollection, setCanRenameCollection] = createSignal(false),
      [isCollectionEditing, setIsCollectionEditing] = createSignal(false),
      [reorderRail, setReorderRail] = createSignal(false),
      [canReorder, setCanReorder] = createSignal(false),
      cancelCollectionEdit = vi.fn<() => void>(),
      startCollectionRename = vi.fn<() => void>(),
      activeNote: { current: number | undefined } = { current: absentNoteId() },
      escapeResumeNoteIdReference: { current: number | undefined } = {
        current: absentNoteId(),
      },
      focusedRowIdReference: { current: number | undefined } = {
        current: absentNoteId(),
      },
      selectedIdsReference: LockedReferenceObject<readonly number[]> = {
        current: emptySelection(),
      },
      rowMap = new Map<number, LockedHTMLElement>([[1, row]]),
      rowActionsMenuMap = new Map<number, { open: () => void }>(),
      menuOpen = vi.fn<() => void>(),
      checkbox = document.createElement("input"),
      outsideCheckbox = document.createElement("input"),
      random = document.createElement("div"),
      modal = document.createElement("div"),
      globalMenu = document.createElement("div"),
      options = {
        allowCreateNote,
        bulkBarRef: { current: bulkBar },
        canRenameCollection,
        canReorder,
        clearFilters: vi.fn<() => void>(),
        clearRowCursor: vi.fn<() => void>(),
        clearSelection: vi.fn<() => void>(),
        columnPan: makePan(),
        confirmOpenRef: { current: false },
        copyNote: vi.fn<(note: ReturnType<typeof makeNote>) => void>(),
        cursor: makeCursor(activeNote, rowMap),
        deleteNote: vi.fn<(id: number) => void>(),
        editorOverlayOpen,
        escapeResumeNoteIdRef: escapeResumeNoteIdReference,
        filterBarRef: { current: { focus: vi.fn<() => void>() } },
        find: makeFind(),
        focusRowByNoteId:
          vi.fn<
            (
              id: number | undefined,
              options?: TableViewTypes.TableRowFocusOptions,
            ) => void
          >(),
        focusTableAnchor: vi.fn<() => void>(),
        focusedRowIdRef: focusedRowIdReference,
        hasActiveFilters,
        isCollectionEditing,
        onCancelCollectionEdit: cancelCollectionEdit,
        onKeyboardReorder: vi.fn<(direction: number) => void>(),
        onReorderBlock: vi.fn<(hint: string | undefined) => void>(),
        openCreateNote: vi.fn<() => void>(),
        openCreateNoteAfter: vi.fn<(id: number) => void>(),
        openEditor: vi.fn<(id: number) => void>(),
        openSlideshow: vi.fn<(id?: number) => void>(),
        orderedNotes,
        reorderHint,
        reorderRail,
        reorderSaveInFlightRef: { current: false },
        rowActionsMenuMapRef: { current: rowActionsMenuMap },
        selectAllRef: { current: selectAll },
        selectedIdsRef: selectedIdsReference,
        selectionTabArmedRef: { current: false },
        setShowShortcutsHelp: vi.fn<(isOpen: boolean) => void>(),
        showShortcutsHelp,
        slideshowActive,
        startCollectionRename,
        tableFocusAnchorRef: { current: anchor },
        tableScreenRef: { current: screen },
        tableShellRef: { current: shell },
      },
      Probe = function Probe(): JSX.Element {
        useTableShortcuts(options);
        return <div />;
      },
      rendered = render(() => <Probe />);
    flushStagedWrites();
    await resolveStagedWrites();
    // Blocked while help open or confirm open.
    setShowShortcutsHelpSignal(true);
    flushStagedWrites();
    dispatch(document.body, "?");

    expect(options.setShowShortcutsHelp).not.toHaveBeenCalled();

    setShowShortcutsHelpSignal(false);
    flushStagedWrites();
    options.confirmOpenRef.current = true;
    dispatch(document.body, "?");

    expect(options.setShowShortcutsHelp).not.toHaveBeenCalled();

    options.confirmOpenRef.current = false;
    // ? opens help and / focuses filter; find shortcut wins first.
    options.find.handleShortcut.mockReturnValueOnce(true);
    dispatch(document.body, "/");

    expect(options.filterBarRef.current.focus).not.toHaveBeenCalled();

    dispatch(document.body, "?");

    expect(options.setShowShortcutsHelp).toHaveBeenCalledWith(true);

    dispatch(document.body, "/");

    expect(options.filterBarRef.current.focus).toHaveBeenCalledTimes(1);

    // Sidebar target ignored.
    dispatch(sidebar, "?");
    dispatch(sidebar, "/");

    expect(options.filterBarRef.current.focus).toHaveBeenCalledTimes(1);

    // Column pan shortcuts: ctrl/shift edges, plain pan by step, alt ignored.
    dispatch(document.body, "ArrowRight", { ctrlKey: true });

    expect(options.columnPan.panColumnsToEdge).toHaveBeenCalledWith(true);

    dispatch(document.body, "ArrowLeft", { shiftKey: true });

    expect(options.columnPan.panColumnsToEdge).toHaveBeenCalledWith(false);

    expect(dispatch(document.body, "ArrowRight").prevent).toHaveBeenCalled();

    expect(options.columnPan.panColumnsBy).toHaveBeenCalledWith(
      COLUMN_PAN_STEP,
    );

    dispatch(document.body, "h");

    expect(options.columnPan.panColumnsBy).toHaveBeenCalledWith(
      -COLUMN_PAN_STEP,
    );

    dispatch(document.body, "ArrowRight", { altKey: true });
    // Editor overlay / slideshow disables table keys.
    setSlideshowActive(true);
    flushStagedWrites();
    dispatch(document.body, "/");

    expect(options.filterBarRef.current.focus).toHaveBeenCalledTimes(1);

    setSlideshowActive(false);
    setEditorOverlayOpen(true);
    flushStagedWrites();
    dispatch(document.body, "ArrowDown");

    expect(options.cursor.moveRowFocus).not.toHaveBeenCalled();

    setEditorOverlayOpen(false);
    flushStagedWrites();
    // Row navigation.
    options.cursor.moveRowFocus.mockClear();
    dispatch(document.body, "ArrowDown");

    expect(options.cursor.moveRowFocus).toHaveBeenCalledWith(
      1,
      expect.any(Object),
    );

    dispatch(document.body, "ArrowUp");

    expect(options.cursor.moveRowFocus).toHaveBeenCalledWith(
      -1,
      expect.any(Object),
    );

    options.selectedIdsRef.current = [2];
    options.cursor.moveRowFocus.mock.calls.at(-1)?.[1]?.onAfterFocus?.(2);

    expect(options.selectionTabArmedRef.current).toBe(true);

    options.cursor.moveRowFocus.mock.calls.at(-1)?.[1]?.onBeforeFirst?.();

    expect(options.filterBarRef.current.focus).toHaveBeenCalledTimes(2);

    dispatch(document.body, "j");
    dispatch(document.body, "PageDown");

    expect(options.cursor.pageRows).toHaveBeenCalledWith(1, expect.any(Object));

    options.cursor.pageRows.mock.calls.at(-1)?.[1]?.onAfterFocus?.(2);

    expect(options.selectionTabArmedRef.current).toBe(true);

    dispatch(document.body, "PageUp");

    expect(options.cursor.pageRows).toHaveBeenCalledWith(
      -1,
      expect.any(Object),
    );

    dispatch(document.body, "ArrowDown", { shiftKey: true });
    options.selectionTabArmedRef.current = false;
    dispatch(document.body, "Home");

    expect(options.focusRowByNoteId).toHaveBeenCalledWith(
      1,
      expect.any(Object),
    );

    options.focusRowByNoteId.mock.calls.at(-1)?.[1]?.after?.();

    expect(options.selectionTabArmedRef.current).toBe(true);

    options.selectionTabArmedRef.current = false;
    dispatch(document.body, "End");

    expect(options.focusRowByNoteId).toHaveBeenCalledWith(
      THIRD_NOTE_ID,
      expect.any(Object),
    );

    options.focusRowByNoteId.mock.calls.at(-1)?.[1]?.after?.();

    expect(options.selectionTabArmedRef.current).toBe(true);

    setOrderedNotes([]);
    flushStagedWrites();

    expect(dispatch(document.body, "Home").prevent).not.toHaveBeenCalled();

    setOrderedNotes(notes);
    flushStagedWrites();
    // Escape resume from anchor on step key.
    options.escapeResumeNoteIdRef.current = 2;
    anchor.focus();
    dispatch(anchor, "ArrowDown");

    expect(options.focusRowByNoteId).toHaveBeenLastCalledWith(2);
    expect(options.escapeResumeNoteIdRef.current).toBeUndefined();

    // Escape with selection on anchor -> clears selection and resumes mouse-only.
    anchor.focus();
    options.selectedIdsRef.current = [2];
    activeNote.current = absentNoteId();
    dispatch(anchor, "Escape");

    expect(options.clearSelection).toHaveBeenCalled();
    expect(options.escapeResumeNoteIdRef.current).toBe(2);

    // Selection escape on non-editable bulk bar focuses active row or anchor.
    options.selectedIdsRef.current = [2];
    activeNote.current = 2;
    options.focusRowByNoteId.mockClear();
    dispatch(bulkBar, "Escape");

    expect(options.focusRowByNoteId).toHaveBeenCalledWith(2);

    options.selectedIdsRef.current = [2];
    activeNote.current = absentNoteId();
    options.focusTableAnchor.mockClear();
    dispatch(bulkBar, "Escape");

    expect(options.escapeResumeNoteIdRef.current).toBe(2);
    expect(options.focusTableAnchor).toHaveBeenCalled();

    // Selection escape on editable text/textarea ignored or row handling.
    options.selectedIdsRef.current = [2];
    dispatch(filterInput, "Escape");
    dispatch(textarea, "Escape");
    options.clearSelection.mockClear();

    expect(options.clearSelection).not.toHaveBeenCalled();

    dispatch(row, "Escape");

    expect(options.focusTableAnchor).toHaveBeenCalledTimes(2);

    options.selectedIdsRef.current = [];
    options.clearRowCursor.mockClear();
    dispatch(row, "Escape");

    expect(options.clearRowCursor).toHaveBeenCalled();

    // Selection escape on random non-table target ignored.
    document.body.append(random);
    activeNote.current = 2;
    options.selectedIdsRef.current = [2];
    options.clearSelection.mockClear();
    dispatch(random, "Escape");

    expect(options.clearSelection).not.toHaveBeenCalled();

    // Selection escape on page background with mouse-only selected and not select-all.
    options.selectedIdsRef.current = [THIRD_NOTE_ID];
    activeNote.current = absentNoteId();
    options.focusTableAnchor.mockClear();
    dispatch(document.body, "Escape");

    expect(options.clearSelection).toHaveBeenCalled();
    expect(options.focusTableAnchor).toHaveBeenCalled();

    // Tab moves to first bulk bar button when selection armed.
    options.selectedIdsRef.current = [2];
    options.selectionTabArmedRef.current = true;
    bulkFirst.focus();
    row.focus();

    expect(dispatch(row, "Tab").prevent).toHaveBeenCalled();
    expect(options.selectionTabArmedRef.current).toBe(false);
    expect(document.activeElement).toBe(bulkFirst);

    // Tab without armed state or disabled target.
    options.selectionTabArmedRef.current = false;
    row.focus();
    dispatch(row, "Tab");
    options.selectionTabArmedRef.current = true;
    options.selectedIdsRef.current = [];
    row.focus();
    dispatch(row, "Tab");
    // Tab when bulk bar has no button.
    bulkBar.replaceChildren();
    options.selectedIdsRef.current = [2];
    options.selectionTabArmedRef.current = true;
    row.focus();
    dispatch(row, "Tab");
    // Escape in table header editable or checkbox focuses first row or anchor.
    options.selectedIdsRef.current = [];
    headerInput.focus();

    expect(dispatch(headerInput, "Escape").prevent).toHaveBeenCalled();
    expect(options.focusRowByNoteId).toHaveBeenCalledWith(1);

    options.focusTableAnchor.mockClear();
    options.clearRowCursor.mockClear();
    setOrderedNotes([]);
    flushStagedWrites();
    dispatch(headerInput, "Escape");

    expect(options.focusTableAnchor).toHaveBeenCalled();
    expect(options.clearRowCursor).toHaveBeenCalled();

    setOrderedNotes(notes);
    flushStagedWrites();
    // Escape with active filters on body/table screen chrome clears.
    setHasActiveFilters(true);
    flushStagedWrites();
    dispatch(document.body, "Escape");

    expect(options.clearFilters).toHaveBeenCalledTimes(1);

    dispatch(screen, "Escape");

    expect(options.clearFilters).toHaveBeenCalledTimes(2);

    dispatch(anchor, "Escape");

    expect(options.clearFilters).toHaveBeenCalledTimes(
      EXPECTED_FILTER_CLEAR_CALLS,
    );

    setHasActiveFilters(false);
    flushStagedWrites();
    // Create note shortcuts when focused row vs not.
    options.openCreateNote.mockClear();
    options.openCreateNoteAfter.mockClear();
    setAllowCreateNote(false);
    flushStagedWrites();
    dispatch(document.body, "a");

    expect(options.openCreateNote).not.toHaveBeenCalled();

    setAllowCreateNote(true);
    flushStagedWrites();
    dispatch(document.body, "a");

    expect(options.openCreateNote).toHaveBeenCalledTimes(1);

    options.focusedRowIdRef.current = 1;
    row.focus();
    dispatch(row, "a");

    expect(options.openCreateNoteAfter).toHaveBeenCalledWith(1);

    // "o" opens row actions menu when focused.
    rowActionsMenuMap.set(1, { open: menuOpen });
    dispatch(row, "o");

    expect(menuOpen).toHaveBeenCalledTimes(1);

    rowActionsMenuMap.clear();
    dispatch(row, "o");

    options.focusedRowIdRef.current = MISSING_NOTE_ID;
    dispatch(document.body, "o");

    options.focusedRowIdRef.current = 1;
    // Row focused shortcuts: e edit, d delete, c copy.
    options.openEditor.mockClear();
    options.deleteNote.mockClear();
    options.copyNote.mockClear();
    row.focus();
    dispatch(row, "e");
    dispatch(row, "d");
    dispatch(row, "c");

    expect(options.openEditor).toHaveBeenCalledWith(1);
    expect(options.deleteNote).toHaveBeenCalledWith(1);
    expect(options.copyNote).toHaveBeenCalledWith(notes[0]);

    // Table checkbox inside row: Enter opens slideshow; row-focused shortcuts work.
    checkbox.type = "checkbox";
    row.append(checkbox);
    checkbox.focus();
    dispatch(checkbox, "Enter");

    expect(options.openSlideshow).toHaveBeenCalledWith(1);

    dispatch(checkbox, "e");

    expect(options.openEditor).toHaveBeenCalledWith(1);

    // Checkbox outside table treated as editable, so shortcuts ignored.
    outsideCheckbox.type = "checkbox";
    document.body.append(outsideCheckbox);
    outsideCheckbox.focus();
    rowMap.set(1, row);
    options.openEditor.mockClear();
    dispatch(outsideCheckbox, "e");

    expect(options.openEditor).not.toHaveBeenCalled();

    // Open editor/copy/delete when row focused but ordered notes lacks id.
    options.focusedRowIdRef.current = MISSING_NOTE_ID;
    row.focus();
    options.openEditor.mockClear();
    dispatch(row, "e");

    expect(options.openEditor).not.toHaveBeenCalled();

    options.focusedRowIdRef.current = 1;
    // Focus within row but not directly row: 'a' uses focusedId; e does not.
    rowButton.focus();
    options.openCreateNoteAfter.mockClear();
    dispatch(rowButton, "a");

    expect(options.openCreateNoteAfter).toHaveBeenCalledWith(1);

    // Keyboard reorder shortcuts with modifiers.
    options.focusedRowIdRef.current = 1;
    row.focus();
    dispatch(row, "ArrowUp", { altKey: true });

    expect(options.onReorderBlock).toHaveBeenCalledWith("Clear filters");

    setReorderRail(true);
    setCanReorder(false);
    flushStagedWrites();
    dispatch(row, "ArrowDown", { altKey: true });

    expect(options.onKeyboardReorder).not.toHaveBeenCalled();

    options.reorderSaveInFlightRef.current = true;
    dispatch(row, "ArrowDown", { altKey: true });

    expect(options.onKeyboardReorder).toHaveBeenCalledWith(1);

    setCanReorder(true);
    options.reorderSaveInFlightRef.current = false;
    flushStagedWrites();
    dispatch(row, "ArrowUp", { altKey: true });

    expect(options.onKeyboardReorder).toHaveBeenCalledWith(-1);

    // Modified shortcut outside row returns.
    dispatch(document.body, "ArrowDown", { altKey: true });
    // Table screen chrome nested in modal excluded.
    modal.setAttribute("class", "edit-note-overlay");
    screen.append(modal);
    dispatch(modal, "Escape");
    // Modal global menu query causes overlayOwnsKeys to skip find.
    globalMenu.setAttribute("role", "menu");
    document.body.append(globalMenu);
    options.find.handleShortcut.mockClear();
    dispatch(document.body, "/");

    expect(options.find.handleShortcut).not.toHaveBeenCalled();

    globalMenu.remove();
    // Collection edit Escape and rename shortcut work outside a focused row.
    // They yield when focus is within a row.
    anchor.focus();
    setCanRenameCollection(true);
    setIsCollectionEditing(true);
    flushStagedWrites();
    dispatch(document.body, "Escape");
    dispatch(document.body, "e");

    expect(cancelCollectionEdit).toHaveBeenCalledTimes(1);
    expect(startCollectionRename).toHaveBeenCalledTimes(1);

    options.focusedRowIdRef.current = 1;
    rowButton.focus();
    dispatch(document.body, "Escape");
    dispatch(rowButton, "e");

    expect(cancelCollectionEdit).toHaveBeenCalledTimes(1);
    expect(startCollectionRename).toHaveBeenCalledTimes(1);

    rendered.unmount();
    modal.remove();
    random.remove();
    outsideCheckbox.remove();
    screen.remove();
    bulkBar.remove();
    sidebar.remove();
    // Default page target for stale selection escape when body is page background.
    await runBodyBackgroundEscape(options);
  });
});
