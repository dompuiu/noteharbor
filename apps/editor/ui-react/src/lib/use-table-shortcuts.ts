import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useEffectEvent,
} from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import editableElementModule from "./editable-element";
import tableColumnPanModule from "./table-column-pan";

// The window-level shortcut handler for the Table screen. It owns no state: the
// Screen passes the current view, refs and handlers, and the module decides
// Which key belongs to which surface. Decomposed into one function per key
// Group so each rule stays readable.
interface UseTableShortcutsOptions {
  activeNoteId: number | undefined;
  announceReorderBlock: (message: string | undefined) => void;
  bulkBarRef: RefObject<HTMLDivElement | null>;
  canRenameCollection: boolean;
  canReorder: boolean;
  clearRowCursor: () => void;
  clearSelection: () => void;
  collection: DomainTypes.Collection | undefined;
  collectionId: number | undefined;
  cancelCollectionRename: () => void;
  confirmOpenRef: RefObject<boolean>;
  editorOverlayOpen: boolean;
  escapeResumeNoteIdRef: RefObject<number | undefined>;
  focusFilterBar: () => void;
  findHandleShortcut: (event: KeyboardEvent) => boolean;
  focusRowByNoteId: (
    noteId: number,
    options?: { after?: () => void; pinToTop?: boolean },
  ) => void;
  focusTableAnchor: () => void;
  focusedRowIdRef: RefObject<number | undefined>;
  handleCopyNoteDetails: (note: DomainTypes.Note) => void;
  handleDeleteNote: (noteId: number) => Promise<boolean> | void;
  handleKeyboardReorder: (direction: number) => void;
  hasActiveFilters: boolean;
  isCollectionEditing: boolean;
  isNewCollection: boolean;
  moveRowFocus: (
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  noCollections: boolean;
  onCancelCollectionEdit?: () => void;
  openCreateNote: () => void;
  openCreateNoteAfter: (referenceNoteId: number) => void;
  openEditor: (noteId: number) => void;
  openSlideshow: (noteId?: number) => void;
  orderedNotes: DomainTypes.Note[];
  pageTable: (
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  panColumnsBy: (delta: number) => boolean;
  panColumnsToEdge: (isToEnd: boolean) => boolean;
  renamingCollection: boolean;
  reorderHint: string | undefined;
  reorderRail: boolean;
  reorderSaveInFlightRef: RefObject<boolean>;
  rowActionsMenuMapRef: RefObject<
    Map<number, TableViewTypes.ActionsMenuHandle>
  >;
  rowElementMapRef: RefObject<Map<number, HTMLElement>>;
  savingCollectionRename: boolean;
  selectAllRef: RefObject<HTMLInputElement | null>;
  selectedIdsRef: RefObject<number[]>;
  selectionTabArmedRef: RefObject<boolean>;
  setConditions: Dispatch<SetStateAction<DomainTypes.FilterCondition[]>>;
  setShowShortcutsHelp: (isOpen: boolean) => void;
  showShortcutsHelp: boolean;
  slideshowRouteActive: boolean;
  startCollectionRename: () => void;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
  tableScreenRef: RefObject<HTMLElement | null>;
  tableShellRef: RefObject<HTMLDivElement | null>;
}

interface KeyContext {
  editable: boolean;
  event: KeyboardEvent;
  tableCheckboxFocused: boolean;
  tableKeysActive: boolean;
}

interface ColumnDirection {
  pointsToEnd: boolean;
  pointsToStart: boolean;
}

interface EscapeResumeNavigationOptions {
  escapeResumeNoteIdRef: RefObject<number | undefined>;
  event: KeyboardEvent;
  focusRowByNoteId: UseTableShortcutsOptions["focusRowByNoteId"];
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
}

interface RowStepKeyOptions {
  armSelectionTabForRowMove: (noteId: number | undefined) => void;
  event: KeyboardEvent;
  moveRowFocus: UseTableShortcutsOptions["moveRowFocus"];
}

interface RowPageKeyOptions {
  armSelectionTabForRowMove: (noteId: number | undefined) => void;
  event: KeyboardEvent;
  pageTable: UseTableShortcutsOptions["pageTable"];
}

interface FocusEdgeRowOptions {
  armSelectionTabForRowMove: (noteId: number | undefined) => void;
  focusRowByNoteId: UseTableShortcutsOptions["focusRowByNoteId"];
  key: string;
  orderedNotes: DomainTypes.Note[];
}

interface RowEdgeKeyOptions {
  armSelectionTabForRowMove: (noteId: number | undefined) => void;
  event: KeyboardEvent;
  focusRowByNoteId: UseTableShortcutsOptions["focusRowByNoteId"];
  orderedNotes: DomainTypes.Note[];
}

interface SelectionEscapeTargetOptions {
  selectAllRef: RefObject<HTMLInputElement | null>;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
  tableScreenRef: RefObject<HTMLElement | null>;
  tableShellRef: RefObject<HTMLDivElement | null>;
  target: Element;
}

interface SelectionEscapeTarget {
  inBulkBar: boolean;
  inRow: boolean;
  isSelectAll: boolean;
  isOnAnchor: boolean;
  onScreenChrome: boolean;
}

interface ApplySelectionEscapeOptions {
  activeNoteId: number | undefined;
  clearSelection: () => void;
  escapeResumeNoteIdRef: RefObject<number | undefined>;
  event: KeyboardEvent;
  focusBulkBarExitTarget: (mouseOnlyResumeId: number | undefined) => void;
  focusTableAnchor: () => void;
  isPageBackgroundFocused: boolean;
  selectedIdsRef: RefObject<number[]>;
  target: SelectionEscapeTarget;
}

interface ReorderShortcutOptions {
  context: KeyContext;
  event: KeyboardEvent;
}

interface ApplyFocusedRowShortcutOptions {
  event: KeyboardEvent;
  focusedNote: DomainTypes.Note;
  handleCopyNoteDetails: UseTableShortcutsOptions["handleCopyNoteDetails"];
  handleDeleteNote: UseTableShortcutsOptions["handleDeleteNote"];
  openEditor: UseTableShortcutsOptions["openEditor"];
  openSlideshow: UseTableShortcutsOptions["openSlideshow"];
  isRowCheckboxFocused: boolean;
}

interface DispatchGlobalTableKeyOptions {
  buildKeyContext: (event: KeyboardEvent) => KeyContext;
  columnDirection: (event: KeyboardEvent) => ColumnDirection;
  event: KeyboardEvent;
  doesHandleFocusEscapes: (context: KeyContext) => boolean;
  doesHandleOwnedKeys: (
    context: KeyContext,
    direction: ColumnDirection,
  ) => boolean;
  doesHandlePageKeys: (context: KeyContext) => boolean;
  handleRowKeys: (event: KeyboardEvent, context: KeyContext) => void;
  doesHandleTableNavigation: (
    context: KeyContext,
    direction: ColumnDirection,
  ) => boolean;
}

const { MODAL_SURFACE_SELECTOR, TABLE_RAIL_SELECTOR, isEditableElement } =
    editableElementModule,
  { COLUMN_SCROLL_STEP } = tableColumnPanModule,
  isPageBackgroundTarget = function isPageBackgroundTarget(
    target: EventTarget | undefined,
  ): boolean {
    // A click on non-focusable chrome leaves the document's active element on
    // <body> / <html>.
    return target === document.body || target === document.documentElement;
  },
  doesOverlayOwnReorderKeys = function doesOverlayOwnReorderKeys(
    target: EventTarget | undefined,
  ): boolean {
    // A row menu or any other open menu/listbox claims the arrows while it is on
    // Screen, even if focus has returned to its trigger. Modal surfaces (row
    // Menu dialogs, the editor, the slideshow) already stop the table through
    // `tableKeysActive`; this also covers the panel's own focused items.
    return (
      (target instanceof Element &&
        Boolean(target.closest(MODAL_SURFACE_SELECTOR))) ||
      Boolean(document.querySelector("[role='menu'], [role='listbox']"))
    );
  },
  isScreenChromeTarget = function isScreenChromeTarget(
    target: EventTarget | undefined,
    tableScreenReference: RefObject<HTMLElement | null>,
    tableShellReference: RefObject<HTMLDivElement | null>,
  ): boolean {
    // Escape above the table must still reach the table's state. The page
    // Background counts, and so does the screen's own chrome (title row,
    // Toolbar, footer) outside the table card. Controls inside the card
    // Keep their own keys, and modal surfaces own every key. The rail is
    // Chrome too: it holds the view controls, not row content, so Escape
    // There keeps reaching the table even though it lives on the card.
    if (isPageBackgroundTarget(target)) {
      return true;
    }

    return (
      target instanceof Element &&
      Boolean(tableScreenReference.current?.contains(target)) &&
      (!tableShellReference.current?.contains(target) ||
        Boolean(target.closest(TABLE_RAIL_SELECTOR))) &&
      !target.closest(MODAL_SURFACE_SELECTOR)
    );
  },
  rowStepDelta = function rowStepDelta(key: string): number | undefined {
    if (key === "ArrowDown" || key === "j") {
      return 1;
    }
    if (key === "ArrowUp" || key === "k") {
      return -1;
    }
    return undefined;
  },
  pageDeltaFor = function pageDeltaFor(key: string): number | undefined {
    if (key === "PageDown") {
      return 1;
    }
    if (key === "PageUp") {
      return -1;
    }
    return undefined;
  },
  isEdgeNavigationKey = function isEdgeNavigationKey(key: string): boolean {
    return key === "Home" || key === "End";
  },
  doesHandleEscapeResumeKey = function doesHandleEscapeResumeKey({
    escapeResumeNoteIdRef,
    event,
    focusRowByNoteId,
    tableFocusAnchorRef,
  }: EscapeResumeNavigationOptions): boolean {
    // After Escape dropped a mouse-only selection to the anchor, the
    // First arrow press paints the row the pointer last touched rather
    // Than walking from the top of the table.
    if (
      escapeResumeNoteIdRef.current == undefined ||
      document.activeElement !== tableFocusAnchorRef.current ||
      event.shiftKey ||
      rowStepDelta(event.key) == undefined
    ) {
      return false;
    }

    const resumeNoteId = escapeResumeNoteIdRef.current;
    escapeResumeNoteIdRef.current = undefined;
    event.preventDefault();
    focusRowByNoteId(resumeNoteId);
    return true;
  },
  doesHandleRowStepKey = function doesHandleRowStepKey({
    armSelectionTabForRowMove,
    event,
    moveRowFocus,
  }: RowStepKeyOptions): boolean {
    if (event.shiftKey) {
      return false;
    }

    const direction = rowStepDelta(event.key);

    if (direction == undefined) {
      return false;
    }

    event.preventDefault();
    moveRowFocus(direction, armSelectionTabForRowMove);
    return true;
  },
  doesHandleRowPageKey = function doesHandleRowPageKey({
    armSelectionTabForRowMove,
    event,
    pageTable,
  }: RowPageKeyOptions): boolean {
    const direction = pageDeltaFor(event.key);

    if (direction == undefined) {
      return false;
    }

    event.preventDefault();
    pageTable(direction, armSelectionTabForRowMove);
    return true;
  },
  edgeNoteFor = function edgeNoteFor(
    orderedNotes: DomainTypes.Note[],
    key: string,
  ): DomainTypes.Note | undefined {
    if (key === "Home") {
      return orderedNotes.at(0);
    }
    return orderedNotes.at(-1);
  },
  focusEdgeRow = function focusEdgeRow({
    armSelectionTabForRowMove,
    focusRowByNoteId,
    key,
    orderedNotes,
  }: FocusEdgeRowOptions): void {
    const note = edgeNoteFor(orderedNotes, key);

    if (note) {
      focusRowByNoteId(note.id, {
        after: () => armSelectionTabForRowMove(note.id),
      });
    }
  },
  doesHandleRowEdgeKey = function doesHandleRowEdgeKey({
    armSelectionTabForRowMove,
    event,
    focusRowByNoteId,
    orderedNotes,
  }: RowEdgeKeyOptions): boolean {
    if (!isEdgeNavigationKey(event.key)) {
      return false;
    }

    event.preventDefault();
    focusEdgeRow({
      armSelectionTabForRowMove,
      focusRowByNoteId,
      key: event.key,
      orderedNotes,
    });
    return true;
  },
  classifySelectionEscapeTarget = function classifySelectionEscapeTarget({
    selectAllRef,
    tableFocusAnchorRef,
    tableScreenRef,
    tableShellRef,
    target,
  }: SelectionEscapeTargetOptions): SelectionEscapeTarget {
    return {
      inBulkBar: Boolean(target.closest(".table-bulk-bar")),
      inRow: Boolean(target.closest("tr.table-row-link")),
      isOnAnchor: target === tableFocusAnchorRef.current,
      isSelectAll: target === selectAllRef.current,
      onScreenChrome: isScreenChromeTarget(
        target,
        tableScreenRef,
        tableShellRef,
      ),
    };
  },
  isSelectionEscapeSurface = function isSelectionEscapeSurface(
    target: SelectionEscapeTarget,
  ): boolean {
    return (
      target.inBulkBar ||
      target.inRow ||
      target.isSelectAll ||
      target.isOnAnchor ||
      target.onScreenChrome
    );
  },
  mouseOnlyResumeNoteId = function mouseOnlyResumeNoteId(
    activeNoteId: number | undefined,
    selectedIdsReference: RefObject<number[]>,
  ): number | undefined {
    if (activeNoteId != undefined) {
      return undefined;
    }
    return selectedIdsReference.current.at(-1) ?? undefined;
  },
  applySelectionEscape = function applySelectionEscape({
    activeNoteId,
    clearSelection,
    escapeResumeNoteIdRef,
    event,
    focusBulkBarExitTarget,
    focusTableAnchor,
    isPageBackgroundFocused,
    selectedIdsRef,
    target,
  }: ApplySelectionEscapeOptions): void {
    const mouseOnlyResumeId = mouseOnlyResumeNoteId(
      activeNoteId,
      selectedIdsRef,
    );

    event.preventDefault();
    clearSelection();

    if (target.inBulkBar) {
      focusBulkBarExitTarget(mouseOnlyResumeId);
      return;
    }

    // A mouse-made selection has no painted row cursor, but the last
    // Clicked checkbox still holds focus. Remember that row so the next
    // Arrow press can paint it once the user is back on the keyboard.
    if (mouseOnlyResumeId != undefined && !target.isSelectAll) {
      escapeResumeNoteIdRef.current = mouseOnlyResumeId;
    }

    if (
      isPageBackgroundFocused ||
      (target.inRow && mouseOnlyResumeId != undefined)
    ) {
      focusTableAnchor();
    }
  },
  reorderDirectionFor = function reorderDirectionFor(
    event: KeyboardEvent,
  ): number | undefined {
    if (event.key === "ArrowUp") {
      return -1;
    }
    if (event.key === "ArrowDown") {
      return 1;
    }
    return undefined;
  },
  isReorderShortcutEligible = function isReorderShortcutEligible(
    context: KeyContext,
    event: KeyboardEvent,
  ): boolean {
    return (
      context.tableKeysActive &&
      event.altKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !context.editable &&
      event.target instanceof Element &&
      Boolean(event.target.closest("tr.table-row-link")) &&
      !doesOverlayOwnReorderKeys(event.target)
    );
  },
  reorderShortcutDirection = function reorderShortcutDirection({
    context,
    event,
  }: ReorderShortcutOptions): number | undefined {
    const direction = reorderDirectionFor(event);

    if (direction == undefined) {
      return undefined;
    }

    if (!isReorderShortcutEligible(context, event)) {
      return undefined;
    }

    return direction;
  },
  doesConsumeFocusedRowShortcut = function doesConsumeFocusedRowShortcut(
    event: KeyboardEvent,
    action: () => void,
  ): boolean {
    event.preventDefault();
    action();
    return true;
  },
  doesApplyFocusedRowShortcut = function doesApplyFocusedRowShortcut({
    event,
    focusedNote,
    handleCopyNoteDetails,
    handleDeleteNote,
    openEditor,
    openSlideshow,
    isRowCheckboxFocused,
  }: ApplyFocusedRowShortcutOptions): boolean {
    // Enter on a row checkbox opens the note, matching Enter on the row
    // Itself. The checkbox's own Space keeps toggling the selection.
    if (isRowCheckboxFocused && event.key === "Enter") {
      return doesConsumeFocusedRowShortcut(event, () =>
        openSlideshow(focusedNote.id),
      );
    }

    if (event.key === "e") {
      return doesConsumeFocusedRowShortcut(event, () =>
        openEditor(focusedNote.id),
      );
    }

    if (event.key === "d") {
      return doesConsumeFocusedRowShortcut(event, () => {
        void handleDeleteNote(focusedNote.id);
      });
    }

    if (event.key === "c") {
      return doesConsumeFocusedRowShortcut(event, () =>
        handleCopyNoteDetails(focusedNote),
      );
    }

    return false;
  },
  doesHandleShortcutHelpKey = function doesHandleShortcutHelpKey(
    context: KeyContext,
    setShowShortcutsHelp: (isOpen: boolean) => void,
  ): boolean {
    if (context.editable || context.event.key !== "?") {
      return false;
    }

    context.event.preventDefault();
    setShowShortcutsHelp(true);
    return true;
  },
  dispatchGlobalTableKey = function dispatchGlobalTableKey({
    buildKeyContext,
    columnDirection,
    event,
    doesHandleFocusEscapes,
    doesHandleOwnedKeys,
    doesHandlePageKeys,
    handleRowKeys,
    doesHandleTableNavigation,
  }: DispatchGlobalTableKeyOptions): void {
    const context = buildKeyContext(event),
      direction = columnDirection(event);

    if (doesHandleOwnedKeys(context, direction)) {
      return;
    }

    if (doesHandlePageKeys(context)) {
      return;
    }

    if (doesHandleFocusEscapes(context)) {
      return;
    }

    if (doesHandleTableNavigation(context, direction)) {
      return;
    }

    handleRowKeys(event, context);
  },
  useTableShortcuts = function useTableShortcuts(
    options: UseTableShortcutsOptions,
  ) {
    const {
        activeNoteId,
        announceReorderBlock,
        bulkBarRef,
        cancelCollectionRename,
        canRenameCollection,
        canReorder,
        clearRowCursor,
        clearSelection,
        collection,
        collectionId,
        confirmOpenRef,
        editorOverlayOpen,
        escapeResumeNoteIdRef,
        findHandleShortcut,
        focusFilterBar,
        focusRowByNoteId,
        focusTableAnchor,
        focusedRowIdRef,
        handleCopyNoteDetails,
        handleDeleteNote,
        handleKeyboardReorder,
        hasActiveFilters,
        isCollectionEditing,
        isNewCollection,
        moveRowFocus,
        noCollections,
        onCancelCollectionEdit,
        openCreateNote,
        openCreateNoteAfter,
        openEditor,
        openSlideshow,
        orderedNotes,
        pageTable,
        panColumnsBy,
        panColumnsToEdge,
        renamingCollection,
        reorderHint,
        reorderRail,
        reorderSaveInFlightRef,
        rowActionsMenuMapRef,
        rowElementMapRef,
        savingCollectionRename,
        selectAllRef,
        selectedIdsRef,
        selectionTabArmedRef,
        setConditions,
        setShowShortcutsHelp,
        showShortcutsHelp,
        slideshowRouteActive,
        startCollectionRename,
        tableFocusAnchorRef,
        tableScreenRef,
        tableShellRef,
      } = options,
      runGlobalKeyDown = useEffectEvent((event: KeyboardEvent) => {
        // The row-navigation keys share one meaning whether the row itself or a
        // Checkbox inside it holds focus: arrows/j/k move the cursor, Page and
        // Home/End jump, and a held Shift rests where it is. Returns whether the
        // Key was one of them.
        const armSelectionTabForRowMove = function armSelectionTabForRowMove(
            noteId: number | undefined,
          ) {
            // With a selection on screen, moving the row cursor makes the bar the
            // Next Tab stop again. The cursor calls this after the target row has
            // Focus, including a virtualized row that had to mount first.
            if (noteId == undefined || selectedIdsRef.current.length === 0) {
              return;
            }

            selectionTabArmedRef.current = true;
          },
          doesHandleRowNavigation = function doesHandleRowNavigation(
            event: KeyboardEvent,
          ): boolean {
            if (
              doesHandleEscapeResumeKey({
                escapeResumeNoteIdRef,
                event,
                focusRowByNoteId,
                tableFocusAnchorRef,
              })
            ) {
              return true;
            }

            if (
              doesHandleRowStepKey({
                armSelectionTabForRowMove,
                event,
                moveRowFocus,
              })
            ) {
              return true;
            }

            if (
              doesHandleRowPageKey({
                armSelectionTabForRowMove,
                event,
                pageTable,
              })
            ) {
              return true;
            }

            if (
              doesHandleRowEdgeKey({
                armSelectionTabForRowMove,
                event,
                focusRowByNoteId,
                orderedNotes,
              })
            ) {
              return true;
            }

            return false;
          },
          doesHandleRowEscape = function doesHandleRowEscape(
            event: KeyboardEvent,
          ): boolean {
            // Escape anywhere in a row — the row itself or a control inside it,
            // Such as the checkbox, the denomination link or the actions button —
            // Drops the row cursor and returns focus to the table anchor. Menus
            // And popovers that own Escape stop the event before it reaches here,
            // So they still close first. The anchor is focused explicitly (rather
            // Than just blurring) so a following Tab press lands on the header's
            // "select all" checkbox, and a further Escape can still clear filters.
            if (
              event.key !== "Escape" ||
              !(event.target instanceof HTMLElement) ||
              !event.target.closest("tr.table-row-link")
            ) {
              return false;
            }

            event.preventDefault();
            focusTableAnchor();
            clearRowCursor();
            return true;
          },
          focusBulkBarExitTarget = function focusBulkBarExitTarget(
            mouseOnlyResumeId: number | undefined,
          ) {
            // The bar unmounts with the selection, so hand focus back before it
            // Goes. With a live row cursor (the painted highlight, not just the
            // Focus memory a mouse click leaves) the cursor survives and the next
            // Escape drops it; without one (select-all, then Tab) the anchor is the
            // Only sensible place left.
            let cursorId;
            if (
              activeNoteId != undefined &&
              orderedNotes.some((note) => note.id === activeNoteId)
            ) {
              cursorId = activeNoteId;
            } else {
              cursorId = undefined;
            }

            if (cursorId != undefined) {
              focusRowByNoteId(cursorId);
              return;
            }

            if (mouseOnlyResumeId != undefined) {
              escapeResumeNoteIdRef.current = mouseOnlyResumeId;
            }

            focusTableAnchor();
          },
          doesHandleSelectionEscape = function doesHandleSelectionEscape(
            event: KeyboardEvent,
          ): boolean {
            // Selection is a level above the row cursor. Escape with a selection
            // On screen drops the selection and leaves focus (and the cursor)
            // Alone, so a second Escape is what sends the cursor to the anchor.
            // Only surfaces that belong to the table's selection respond: rows,
            // The selection bar, the header's select-all checkbox, the anchor,
            // And the screen chrome above the table. Text fields keep their own
            // Escape.
            if (
              event.key !== "Escape" ||
              selectedIdsRef.current.length === 0 ||
              !(event.target instanceof Element)
            ) {
              return false;
            }

            const selectionTarget = event.target,
              isPageBackgroundFocused = isPageBackgroundTarget(selectionTarget),
              // A text field inside a row still owns its own Escape.
              isCheckbox =
                selectionTarget instanceof HTMLInputElement &&
                selectionTarget.type === "checkbox",
              targets = classifySelectionEscapeTarget({
                selectAllRef,
                tableFocusAnchorRef,
                tableScreenRef,
                tableShellRef,
                target: selectionTarget,
              });

            if (!isCheckbox && isEditableElement(selectionTarget)) {
              return false;
            }

            if (!isSelectionEscapeSurface(targets)) {
              return false;
            }

            applySelectionEscape({
              activeNoteId,
              clearSelection,
              escapeResumeNoteIdRef,
              event,
              focusBulkBarExitTarget,
              focusTableAnchor,
              isPageBackgroundFocused,
              selectedIdsRef,
              target: targets,
            });
            return true;
          },
          doesHandleReorderShortcut = function doesHandleReorderShortcut(
            context: KeyContext,
          ): boolean {
            const { event } = context,
              reorderDirection = reorderShortcutDirection({ context, event });

            if (reorderDirection == undefined) {
              return false;
            }

            event.preventDefault();

            if (!reorderRail) {
              announceReorderBlock(reorderHint);
              return true;
            }

            if (canReorder || reorderSaveInFlightRef.current) {
              // A keyboard burst may queue behind its own save; a drag save keeps
              // The table closed to reordering until it lands.
              handleKeyboardReorder(reorderDirection);
            }

            return true;
          },
          columnDirection = function columnDirection(event: KeyboardEvent): {
            pointsToEnd: boolean;
            pointsToStart: boolean;
          } {
            // Cmd/Ctrl/Shift + Left/Right (or h/l) jumps to the first/last column,
            // Like the Viewer. The uppercase spellings cover a held Shift and Caps
            // Lock.
            return {
              pointsToEnd: ["ArrowRight", "L", "l"].includes(event.key),
              pointsToStart: ["ArrowLeft", "H", "h"].includes(event.key),
            };
          },
          doesHandleColumnJump = function doesHandleColumnJump(
            context: KeyContext,
            direction: { pointsToEnd: boolean; pointsToStart: boolean },
          ): boolean {
            const { editable, event, tableKeysActive } = context;

            if (
              !tableKeysActive ||
              !(event.metaKey || event.ctrlKey || event.shiftKey) ||
              event.altKey ||
              editable ||
              (!direction.pointsToEnd && !direction.pointsToStart) ||
              !panColumnsToEdge(direction.pointsToEnd)
            ) {
              return false;
            }

            event.preventDefault();
            return true;
          },
          doesHandleRenameEscape = function doesHandleRenameEscape(
            event: KeyboardEvent,
          ): boolean {
            // Esc closes an inline rename even after focus moved out of its field.
            // The field itself handles the press while focused, before this runs.
            // Mid-save, the request wins: the name is already on its way.
            if (event.key !== "Escape" || !renamingCollection) {
              return false;
            }

            if (!savingCollectionRename) {
              event.preventDefault();
              cancelCollectionRename();
            }

            return true;
          },
          doesHandleTabToBulkBar = function doesHandleTabToBulkBar({
            event,
            tableKeysActive,
          }: KeyContext): boolean {
            if (
              event.key !== "Tab" ||
              event.shiftKey ||
              !tableKeysActive ||
              !(event.target instanceof Node) ||
              !tableShellRef.current?.contains(event.target) ||
              !selectionTabArmedRef.current ||
              selectedIdsRef.current.length === 0
            ) {
              return false;
            }

            // A fresh selection (or a row-cursor move while one exists) puts the
            // Selection bar at the front of the table's tab cycle: the next Tab
            // Enters its first enabled control instead of walking the row's
            // Checkbox and links.
            const firstBarItem = bulkBarRef.current?.querySelector(
              "button:not([disabled]):not([tabindex='-1'])",
            );

            if (!(firstBarItem instanceof HTMLElement)) {
              return false;
            }

            event.preventDefault();
            selectionTabArmedRef.current = false;
            firstBarItem.focus();
            return true;
          },
          doesHandleHeaderEscape = function doesHandleHeaderEscape({
            editable,
            event,
            tableCheckboxFocused,
          }: KeyContext): boolean {
            if (
              event.key !== "Escape" ||
              !(editable || tableCheckboxFocused) ||
              !(event.target instanceof Element) ||
              !event.target.closest("thead")
            ) {
              return false;
            }

            event.preventDefault();
            // Leave the filter (or the select-all checkbox) and land straight on the
            // First row (Esc behaves like ArrowDown here). With no rows to land on,
            // Fall back to the focus anchor so a further Escape can still clear the
            // Filters.
            if (orderedNotes[0]) {
              focusRowByNoteId(orderedNotes[0].id);
            } else {
              focusTableAnchor();
              clearRowCursor();
            }
            return true;
          },
          doesHandlePlainColumnPan = function doesHandlePlainColumnPan(
            event: KeyboardEvent,
            direction: { pointsToEnd: boolean; pointsToStart: boolean },
          ): boolean {
            if (!direction.pointsToStart && !direction.pointsToEnd) {
              return false;
            }

            let delta;
            if (direction.pointsToStart) {
              delta = -COLUMN_SCROLL_STEP;
            } else {
              delta = COLUMN_SCROLL_STEP;
            }

            if (panColumnsBy(delta)) {
              event.preventDefault();
            }
            return true;
          },
          doesHandleAnchorEscape = function doesHandleAnchorEscape(
            event: KeyboardEvent,
          ): boolean {
            const isOnAnchor = event.target === tableFocusAnchorRef.current,
              isPageBackgroundFocused = isPageBackgroundTarget(
                event.target ?? undefined,
              );

            if (
              event.key !== "Escape" ||
              !(
                isOnAnchor ||
                isScreenChromeTarget(
                  event.target ?? undefined,
                  tableScreenRef,
                  tableShellRef,
                )
              )
            ) {
              return false;
            }

            // Deselected-row state (see above): one more Escape clears the filters,
            // If any are set. Focus stays where the press came from, except on the
            // Page background, where it lands on the anchor.
            if (hasActiveFilters) {
              event.preventDefault();
              setConditions([]);

              if (isPageBackgroundFocused) {
                focusTableAnchor();
              }
            }

            return isOnAnchor || hasActiveFilters;
          },
          doesHandleCreateShortcut = function doesHandleCreateShortcut(
            event: KeyboardEvent,
            isFocusWithinFocusedRow: boolean,
          ): boolean {
            if (event.key !== "a") {
              return false;
            }

            // An empty library has no collection to create a note in. The Add note
            // Button is disabled; the shortcut has to match it. A not-yet-saved
            // Collection has no id to create a note in either.
            if (noCollections || isNewCollection) {
              return true;
            }

            event.preventDefault();

            // "a" opens the create form after the focused row when the cursor is on
            // (or inside) one, otherwise it falls back to the rail's Add note action
            // So the shortcut still works from an empty focus state or right after
            // The row cursor was cleared. This matches the row menu's
            // "Insert note below" item, which advertises the same shortcut.
            if (
              isFocusWithinFocusedRow &&
              focusedRowIdRef.current != undefined
            ) {
              openCreateNoteAfter(focusedRowIdRef.current);
            } else {
              openCreateNote();
            }

            return true;
          },
          doesHandleActionsMenuShortcut =
            function doesHandleActionsMenuShortcut(
              event: KeyboardEvent,
              isFocusWithinFocusedRow: boolean,
            ): boolean {
              if (
                event.key !== "o" ||
                !isFocusWithinFocusedRow ||
                focusedRowIdRef.current == undefined
              ) {
                return false;
              }

              // "o" opens the focused row's actions menu through the menu's own
              // Imperative handle, so it shares the button's open path. Focus may sit
              // On the row or on a control inside it — after Escape returns focus to
              // The actions button, pressing `o` must still reopen the menu.
              const actionsMenu = rowActionsMenuMapRef.current.get(
                focusedRowIdRef.current,
              );

              if (!actionsMenu) {
                return true;
              }

              event.preventDefault();
              actionsMenu.open();
              return true;
            },
          doesHandleCollectionShortcuts =
            function doesHandleCollectionShortcuts(
              event: KeyboardEvent,
              isFocusWithinFocusedRow: boolean,
            ): boolean {
              // No row cursor: Esc leaves the collection edit mode (the title field
              // Itself handles this with its own key handler), and `e` opens it
              // Instead of a note. A not-yet-saved collection already shows its name
              // Field.
              if (
                event.key === "Escape" &&
                !isFocusWithinFocusedRow &&
                isCollectionEditing &&
                onCancelCollectionEdit
              ) {
                event.preventDefault();
                onCancelCollectionEdit();
                return true;
              }

              if (
                event.key === "e" &&
                !isFocusWithinFocusedRow &&
                collection &&
                canRenameCollection &&
                Number.isInteger(collectionId) &&
                !isNewCollection &&
                !isCollectionEditing &&
                !renamingCollection
              ) {
                event.preventDefault();
                startCollectionRename();
                return true;
              }

              return true;
            },
          handleFocusedRowShortcuts = function handleFocusedRowShortcuts(
            event: KeyboardEvent,
            isRowCheckboxFocused: boolean,
          ): void {
            const focusedNote = orderedNotes.find(
              (note) => note.id === focusedRowIdRef.current,
            );

            if (!focusedNote) {
              return;
            }

            doesApplyFocusedRowShortcut({
              event,
              focusedNote,
              handleCopyNoteDetails,
              handleDeleteNote,
              isRowCheckboxFocused,
              openEditor,
              openSlideshow,
            });
          },
          // Only an arrow press may consume the post-Escape resume intent; anything
          // Else means the user moved on.
          resetEscapeResume = function resetEscapeResume(event: KeyboardEvent) {
            if (!["ArrowDown", "ArrowUp", "j", "k"].includes(event.key)) {
              escapeResumeNoteIdRef.current = undefined;
            }
          },
          // A checkbox is a form control but has no caret or text of its own, so it
          // Must not swallow the table's single-key shortcuts. Scope this to
          // Checkboxes inside the table: checkboxes in dialogs and other screens
          // Keep their existing behaviour.
          buildKeyContext = function buildKeyContext(
            event: KeyboardEvent,
          ): KeyContext {
            const tableCheckboxFocused =
              event.target instanceof HTMLInputElement &&
              event.target.type === "checkbox" &&
              Boolean(event.target.closest("table"));

            return {
              editable:
                !tableCheckboxFocused && isEditableElement(event.target),
              event,
              tableCheckboxFocused,
              tableKeysActive: !slideshowRouteActive && !editorOverlayOpen,
            };
          },
          // Find, the sidebar, the reorder keys and a modifier answer before the
          // Single-key handling below; a modifier press belongs to the browser.
          doesHandleOwnedKeys = function doesHandleOwnedKeys(
            context: KeyContext,
            direction: { pointsToEnd: boolean; pointsToStart: boolean },
          ): boolean {
            const { event, tableKeysActive } = context;

            // Find owns its shortcuts from anywhere on the screen, including the
            // Sidebar and the filter field. Menus, dialogs and the editor still win.
            if (
              tableKeysActive &&
              !doesOverlayOwnReorderKeys(event.target ?? undefined) &&
              findHandleShortcut(event)
            ) {
              return true;
            }

            // The sidebar owns its keys while it holds focus. Bail before any of the
            // Table's single-key handling so the rail's cursor and navigation win.
            if (
              event.target instanceof Element &&
              event.target.closest("#app-sidebar")
            ) {
              return true;
            }

            if (
              doesHandleReorderShortcut(context) ||
              doesHandleColumnJump(context, direction)
            ) {
              return true;
            }

            return Boolean(event.metaKey || event.ctrlKey || event.altKey);
          },
          // The two single-key page actions: the help sheet and the filter bar.
          doesHandlePageKeys = function doesHandlePageKeys(
            context: KeyContext,
          ): boolean {
            if (doesHandleShortcutHelpKey(context, setShowShortcutsHelp)) {
              return true;
            }

            // The slideshow and the editor own their keys while they are open.
            if (slideshowRouteActive || editorOverlayOpen) {
              return true;
            }

            if (context.event.key === "/" && !context.editable) {
              context.event.preventDefault();
              focusFilterBar();
              return true;
            }

            return false;
          },
          // Escape and Tab first: they move focus out of a field, a checkbox or a
          // Selected row before a single-key shortcut can claim the press.
          doesHandleFocusEscapes = function doesHandleFocusEscapes(
            context: KeyContext,
          ): boolean {
            return (
              doesHandleRenameEscape(context.event) ||
              doesHandleSelectionEscape(context.event) ||
              doesHandleRowEscape(context.event) ||
              doesHandleTabToBulkBar(context) ||
              doesHandleHeaderEscape(context)
            );
          },
          // Cursor movement, the column pan and the anchor's Escape. A text field
          // Keeps its own keys: caret movement, dropdowns and native editing must win
          // Over the table's single-key shortcuts.
          doesHandleTableNavigation = function doesHandleTableNavigation(
            context: KeyContext,
            direction: { pointsToEnd: boolean; pointsToStart: boolean },
          ): boolean {
            if (context.editable) {
              return true;
            }

            const { event } = context;

            if (
              doesHandleRowNavigation(event) ||
              doesHandlePlainColumnPan(event, direction)
            ) {
              return true;
            }

            return doesHandleAnchorEscape(event);
          },
          // The keys that need a row: create, the actions menu, the collection keys
          // When no row has focus, and the focused row's own shortcuts.
          handleRowKeys = function handleRowKeys(
            event: KeyboardEvent,
            context: KeyContext,
          ): void {
            const focusedRowId = focusedRowIdRef.current,
              focusedRowElement =
                (focusedRowId != undefined &&
                  focusedRowId !== 0 &&
                  rowElementMapRef.current.get(focusedRowId)) ||
                undefined,
              { activeElement } = document,
              // A row checkbox is a nested control with no text of its own. Treat it
              // Like the row for the single-key shortcuts, while Space keeps toggling
              // The selection and the arrow keys keep walking the table.
              isRowCheckboxFocused =
                context.tableCheckboxFocused &&
                focusedRowElement != undefined &&
                focusedRowElement.contains(activeElement),
              // Focusing any control inside a row bubbles focus to the row, so the
              // Row cursor can still be "on" a row while a nested button holds focus.
              // `contains` keeps `a` inserting after that row instead of treating it
              // As no row at all.
              isFocusWithinFocusedRow =
                focusedRowElement != undefined &&
                focusedRowElement.contains(activeElement),
              rowHasFocus =
                Boolean(focusedRowElement) &&
                (activeElement === focusedRowElement || isRowCheckboxFocused);

            if (
              doesHandleCreateShortcut(event, isFocusWithinFocusedRow) ||
              doesHandleActionsMenuShortcut(event, isFocusWithinFocusedRow)
            ) {
              return;
            }

            if (!rowHasFocus) {
              doesHandleCollectionShortcuts(event, isFocusWithinFocusedRow);
              return;
            }

            handleFocusedRowShortcuts(event, isRowCheckboxFocused);
          },
          handleGlobalKeyDown = function handleGlobalKeyDown(
            event: KeyboardEvent,
          ) {
            if (showShortcutsHelp || confirmOpenRef.current) {
              return;
            }

            resetEscapeResume(event);
            dispatchGlobalTableKey({
              buildKeyContext,
              columnDirection,
              doesHandleFocusEscapes,
              doesHandleOwnedKeys,
              doesHandlePageKeys,
              doesHandleTableNavigation,
              event,
              handleRowKeys,
            });
          };

        handleGlobalKeyDown(event);
      });

    useEffect(() => {
      addEventListener("keydown", runGlobalKeyDown);
      return () => removeEventListener("keydown", runGlobalKeyDown);
    }, []);
  };

export default useTableShortcuts;
