// DOM target and row-navigation helpers shared by the Table shortcut handlers.
import type TableShortcutTypes from "./table-shortcut-types";
import editableElementModule from "./editable-element";

type EscapeResumeNavigationOptions =
  TableShortcutTypes["escapeResumeNavigationOptions"];
type FocusEdgeRowOptions = TableShortcutTypes["focusEdgeRowOptions"];
type RowEdgeKeyOptions = TableShortcutTypes["rowEdgeKeyOptions"];
type RowPageKeyOptions = TableShortcutTypes["rowPageKeyOptions"];
type RowStepKeyOptions = TableShortcutTypes["rowStepKeyOptions"];

const { MODAL_SURFACE_SELECTOR, TABLE_RAIL_SELECTOR } = editableElementModule,
  focusedRowElementFor = function focusedRowElementFor(
    rowElementMap: Readonly<Map<number, LockedHTMLElement>>,
    focusedRowId: number | undefined,
  ): LockedHTMLElement | undefined {
    if (focusedRowId === undefined || focusedRowId === 0) {
      return undefined;
    }
    return rowElementMap.get(focusedRowId);
  },
  isPageBackgroundTarget = function isPageBackgroundTarget(
    target: LockedEventTarget | undefined,
  ): boolean {
    // A click on non-focusable chrome leaves the document's active element on
    // <body> / <html>.
    return target === document.body || target === document.documentElement;
  },
  doesOverlayOwnReorderKeys = function doesOverlayOwnReorderKeys(
    target: LockedEventTarget | undefined,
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
    target: LockedEventTarget | undefined,
    tableScreenReference: LockedReferenceObject<LockedHTMLElement | null>,
    tableShellReference: LockedReferenceObject<LockedHTMLDivElement | null>,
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
      (tableShellReference.current?.contains(target) !== true ||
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
      escapeResumeNoteIdRef.current === undefined ||
      document.activeElement !== tableFocusAnchorRef.current ||
      event.shiftKey ||
      rowStepDelta(event.key) === undefined
    ) {
      return false;
    }

    const resumeNoteId = escapeResumeNoteIdRef.current;
    Reflect.set(escapeResumeNoteIdRef, "current", undefined);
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

    if (direction === undefined) {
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

    if (direction === undefined) {
      return false;
    }

    event.preventDefault();
    pageTable(direction, armSelectionTabForRowMove);
    return true;
  },
  edgeNoteFor = function edgeNoteFor(
    orderedNotes: readonly DomainTypes.Note[],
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
        after: () => {
          armSelectionTabForRowMove(note.id);
        },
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
  tableShortcutNavigationModule = {
    doesHandleEscapeResumeKey,
    doesHandleRowEdgeKey,
    doesHandleRowPageKey,
    doesHandleRowStepKey,
    doesOverlayOwnReorderKeys,
    edgeNoteFor,
    focusEdgeRow,
    focusedRowElementFor,
    isEdgeNavigationKey,
    isPageBackgroundTarget,
    isScreenChromeTarget,
    pageDeltaFor,
    rowStepDelta,
  };

export default tableShortcutNavigationModule;
